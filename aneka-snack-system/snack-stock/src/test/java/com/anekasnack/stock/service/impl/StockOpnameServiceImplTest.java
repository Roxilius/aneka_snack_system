package com.anekasnack.stock.service.impl;

import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.entity.OpnameStatus;
import com.anekasnack.stock.entity.StockBalance;
import com.anekasnack.stock.entity.StockLocation;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.stock.entity.StockOpname;
import com.anekasnack.stock.entity.StockOpnameItem;
import com.anekasnack.stock.model.CreateStockOpnameRequest;
import com.anekasnack.stock.model.StockOpnameResponse;
import com.anekasnack.stock.repository.StockBalanceRepository;
import com.anekasnack.stock.repository.StockOpnameItemRepository;
import com.anekasnack.stock.repository.StockOpnameRepository;
import com.anekasnack.stock.service.StockLookup;
import com.anekasnack.stock.service.StockMovementService;
import com.anekasnack.stock.service.StockMovementService.MovementCommand;
import com.anekasnack.stock.service.cache.StockDataCache;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StockOpnameServiceImplTest {

    @Mock
    private StockOpnameRepository opnameRepository;
    @Mock
    private StockOpnameItemRepository itemRepository;
    @Mock
    private StockBalanceRepository balanceRepository;
    @Mock
    private StockMovementService movementService;
    @Mock
    private StockLookup lookup;
    @Mock
    private ProductClient productClient;
    @Mock
    private DocumentNumberClient documentNumberClient;
    @Mock
    private StockDataCache cache;
    @Mock
    private EntityManager entityManager;

    @InjectMocks
    private StockOpnameServiceImpl service;

    private final UUID productId = UUID.randomUUID();
    private final UUID actorId = UUID.randomUUID();
    private StockLocation warehouse;

    @BeforeEach
    void setUp() {
        warehouse = new StockLocation();
        warehouse.setId(UUID.randomUUID());
        warehouse.setType(StockLocationType.WAREHOUSE);
        warehouse.setName("Gudang Utama");
    }

    /** Simulasikan kolom generated: refresh mengisi discrepancy = actual - system. */
    private void stubGeneratedDiscrepancy() {
        doAnswer(inv -> {
            StockOpnameItem item = inv.getArgument(0);
            item.setDiscrepancy(item.getActualQty() - item.getSystemQty());
            return null;
        }).when(entityManager).refresh(any());
    }

    private void stubHappyPath(StockBalance existing) {
        when(lookup.resolveLocation(warehouse.getId())).thenReturn(warehouse);
        when(productClient.getProducts(anyCollection()))
                .thenReturn(Map.of(productId, new ProductClientResponse(productId, "KSB", "Keripik", null, 12000L, "pcs", true, 50)));
        when(documentNumberClient.next("OP")).thenReturn("OP-0526-000001");
        when(opnameRepository.saveAndFlush(any())).thenAnswer(inv -> {
            StockOpname o = inv.getArgument(0);
            o.setId(UUID.randomUUID());
            return o;
        });
        when(balanceRepository.findByLocationForUpdate(warehouse.getId()))
                .thenReturn(existing == null ? List.of() : List.of(existing));
    }

    private StockBalance goodBalance(int qty) {
        StockBalance b = new StockBalance();
        b.setId(UUID.randomUUID());
        b.setProductId(productId);
        b.setLocation(warehouse);
        b.setCondition(StockCondition.GOOD);
        b.setQty(qty);
        return b;
    }

    private CreateStockOpnameRequest request(int actualQty) {
        return new CreateStockOpnameRequest(warehouse.getId(), null, null, "Opname Mei",
                List.of(new CreateStockOpnameRequest.Item(productId, StockCondition.GOOD, actualQty)),
                "Asia/Makassar");
    }

    @Test
    void selisihNegatifMenghasilkanAdjustmentOutDanBalanceTerkoreksi() {
        stubHappyPath(goodBalance(100));
        stubGeneratedDiscrepancy();

        StockOpnameResponse response = service.create(request(80), actorId);

        assertThat(response.status()).isEqualTo(OpnameStatus.COMPLETED);
        assertThat(response.items()).singleElement().satisfies(item -> {
            assertThat(item.systemQty()).isEqualTo(100);
            assertThat(item.actualQty()).isEqualTo(80);
            assertThat(item.discrepancy()).isEqualTo(-20);
        });

        ArgumentCaptor<MovementCommand> captor = ArgumentCaptor.forClass(MovementCommand.class);
        verify(movementService).move(captor.capture());
        MovementCommand cmd = captor.getValue();
        assertThat(cmd.movementType()).isEqualTo(StockMovementType.ADJUSTMENT);
        assertThat(cmd.refType()).isEqualTo(StockMovementRef.OPNAME_ADJUSTMENT);
        assertThat(cmd.fromLocation()).isEqualTo(warehouse); // kurang → OUT dari lokasi
        assertThat(cmd.toLocation()).isNull();
        assertThat(cmd.qty()).isEqualTo(20);
        // Adjustment MEWARISI zona opname, bukan membaca zona server (yang selalu UTC).
        assertThat(cmd.createdTz()).isEqualTo("Asia/Makassar");
        verify(cache).bumpVersion(StockDataCache.RES_OPNAMES, StockDataCache.RES_MOVEMENTS,
                StockDataCache.RES_BALANCES);
    }

    @Test
    void tanpaSelisihTidakAdaAdjustment() {
        stubHappyPath(goodBalance(100));
        stubGeneratedDiscrepancy();

        StockOpnameResponse response = service.create(request(100), actorId);

        assertThat(response.items()).singleElement()
                .satisfies(item -> assertThat(item.discrepancy()).isZero());
        verify(movementService, never()).move(any());
    }

    @Test
    void produkTakDikenalMenolak404() {
        when(lookup.resolveLocation(warehouse.getId())).thenReturn(warehouse);
        when(productClient.getProducts(anyCollection())).thenReturn(Map.of()); // kosong

        assertThatThrownBy(() -> service.create(request(80), actorId))
                .isInstanceOf(ResourceNotFoundException.class);

        verify(documentNumberClient, never()).next(any());
        verify(movementService, never()).move(any());
    }
}
