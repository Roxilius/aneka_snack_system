package com.anekasnack.stock.service.impl;

import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.entity.ProductionBatch;
import com.anekasnack.stock.entity.StockLocation;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.stock.model.CreateProductionBatchRequest;
import com.anekasnack.stock.model.ProductionBatchResponse;
import com.anekasnack.stock.repository.ProductionBatchRepository;
import com.anekasnack.stock.service.StockLookup;
import com.anekasnack.stock.service.StockMovementService;
import com.anekasnack.stock.service.StockMovementService.MovementCommand;
import com.anekasnack.stock.service.cache.StockDataCache;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProductionBatchServiceImplTest {

    @Mock
    private ProductionBatchRepository batchRepository;
    @Mock
    private StockMovementService movementService;
    @Mock
    private StockLookup lookup;
    @Mock
    private DocumentNumberClient documentNumberClient;
    @Mock
    private StockDataCache cache;

    @InjectMocks
    private ProductionBatchServiceImpl service;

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

    private CreateProductionBatchRequest request() {
        return new CreateProductionBatchRequest(productId, 200, "B-2026-052701",
                LocalDate.of(2026, 5, 27), LocalDate.of(2026, 11, 27), warehouse.getId(), "Batch pagi",
                "Asia/Makassar");
    }

    @Test
    void createMenyimpanBatchDanMenaikkanSaldoGoodLewatMovement() {
        when(lookup.resolveLocation(warehouse.getId())).thenReturn(warehouse);
        when(documentNumberClient.next("PB")).thenReturn("PB-0526-000001");
        when(batchRepository.saveAndFlush(any())).thenAnswer(inv -> {
            ProductionBatch b = inv.getArgument(0);
            b.setId(UUID.randomUUID());
            return b;
        });

        ProductionBatchResponse response = service.create(request(), actorId);

        assertThat(response.docNo()).isEqualTo("PB-0526-000001");
        assertThat(response.qty()).isEqualTo(200);
        verify(documentNumberClient, times(1)).next("PB");

        ArgumentCaptor<MovementCommand> captor = ArgumentCaptor.forClass(MovementCommand.class);
        verify(movementService).move(captor.capture());
        MovementCommand cmd = captor.getValue();
        assertThat(cmd.fromLocation()).isNull();
        assertThat(cmd.toLocation()).isEqualTo(warehouse);
        assertThat(cmd.qty()).isEqualTo(200);
        assertThat(cmd.condition()).isEqualTo(StockCondition.GOOD);
        assertThat(cmd.movementType()).isEqualTo(StockMovementType.IN);
        assertThat(cmd.refType()).isEqualTo(StockMovementRef.PRODUCTION);
        // Movement MEWARISI zona batch, bukan membaca zona server (yang selalu UTC).
        // Kalau ini regres, mutasi akan tampil 7 jam meleset dari dokumen yang
        // melahirkannya — di layar yang sama, berdampingan.
        assertThat(cmd.createdTz()).isEqualTo("Asia/Makassar");
        verify(cache).bumpVersion(StockDataCache.RES_BATCHES, StockDataCache.RES_MOVEMENTS,
                StockDataCache.RES_BALANCES);
    }

    @Test
    void createProdukTakDikenalMenolak404TanpaMenyimpan() {
        doThrow(new ResourceNotFoundException("Produk tidak ditemukan"))
                .when(lookup).ensureProductExists(productId);

        assertThatThrownBy(() -> service.create(request(), actorId))
                .isInstanceOf(ResourceNotFoundException.class);

        verify(batchRepository, never()).saveAndFlush(any());
        verify(movementService, never()).move(any());
        verify(documentNumberClient, never()).next(any());
    }
}
