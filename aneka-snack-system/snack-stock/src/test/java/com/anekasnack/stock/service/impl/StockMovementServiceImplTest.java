package com.anekasnack.stock.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.entity.StockBalance;
import com.anekasnack.stock.entity.StockLocation;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.entity.StockMovement;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.stock.model.CreateStockMovementRequest;
import com.anekasnack.stock.repository.StockBalanceRepository;
import com.anekasnack.stock.repository.StockMovementRepository;
import com.anekasnack.stock.service.StockLookup;
import com.anekasnack.stock.service.StockMovementService.MovementCommand;
import com.anekasnack.stock.service.cache.StockDataCache;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StockMovementServiceImplTest {

    @Mock
    private StockMovementRepository movementRepository;
    @Mock
    private StockBalanceRepository balanceRepository;
    @Mock
    private StockLookup lookup;
    @Mock
    private StockDataCache cache;

    @InjectMocks
    private StockMovementServiceImpl service;

    private final UUID productId = UUID.randomUUID();
    private final UUID actorId = UUID.randomUUID();
    private StockLocation warehouse;
    private StockLocation van;

    @BeforeEach
    void setUp() {
        warehouse = location(StockLocationType.WAREHOUSE);
        van = location(StockLocationType.VAN);
    }

    private void stubSaveEcho() {
        when(movementRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    private StockLocation location(StockLocationType type) {
        StockLocation loc = new StockLocation();
        loc.setId(UUID.randomUUID());
        loc.setType(type);
        loc.setName(type.name());
        return loc;
    }

    private StockBalance balance(StockLocation loc, int qty) {
        StockBalance b = new StockBalance();
        b.setId(UUID.randomUUID());
        b.setProductId(productId);
        b.setLocation(loc);
        b.setCondition(StockCondition.GOOD);
        b.setQty(qty);
        return b;
    }

    @Test
    void moveInProduksiMembuatSaldoBaruDiTujuan() {
        stubSaveEcho();
        when(balanceRepository.findForUpdate(productId, warehouse.getId(), StockCondition.GOOD))
                .thenReturn(Optional.empty());

        StockMovement movement = service.move(new MovementCommand(productId, null, warehouse, 200,
                StockCondition.GOOD, StockMovementType.IN, StockMovementRef.PRODUCTION,
                UUID.randomUUID(), "PB-0726-000009", actorId, null, "Asia/Makassar"));

        assertThat(movement.getQty()).isEqualTo(200);
        assertThat(movement.getMovementType()).isEqualTo(StockMovementType.IN);
        // docNo ikut tercatat di ledger: tanpa ini layar riwayat tak punya cara
        // menyebut dokumen penyebab sebuah pergerakan.
        assertThat(movement.getDocNo()).isEqualTo("PB-0726-000009");
        // Zona ikut dari command, bukan dari server: mutasi dan dokumen sumbernya harus
        // tampil pada jam yang sama.
        assertThat(movement.getCreatedTz()).isEqualTo("Asia/Makassar");
        // Saldo baru dibuat & disimpan dengan qty awal = qty movement.
        verify(balanceRepository).save(org.mockito.ArgumentMatchers.argThat(
                b -> b.getQty() == 200 && b.getLocation() == warehouse));
    }

    @Test
    void transferMengurangiAsalDanMenambahTujuan() {
        stubSaveEcho();
        StockBalance from = balance(warehouse, 100);
        StockBalance to = balance(van, 10);
        when(lookup.resolveLocation(warehouse.getId())).thenReturn(warehouse);
        when(lookup.resolveLocation(van.getId())).thenReturn(van);
        when(balanceRepository.findForUpdate(productId, warehouse.getId(), StockCondition.GOOD))
                .thenReturn(Optional.of(from));
        when(balanceRepository.findForUpdate(productId, van.getId(), StockCondition.GOOD))
                .thenReturn(Optional.of(to));

        service.createManual(new CreateStockMovementRequest(productId, warehouse.getId(), van.getId(),
                30, StockCondition.GOOD, StockMovementType.TRANSFER, StockMovementRef.MANUAL, null,
                "Asia/Makassar"), actorId);

        assertThat(from.getQty()).isEqualTo(70);
        assertThat(to.getQty()).isEqualTo(40);
        verify(cache).bumpVersion(StockDataCache.RES_MOVEMENTS, StockDataCache.RES_BALANCES);
    }

    @Test
    void stokKurangDitolak422StockInsufficient() {
        StockBalance from = balance(warehouse, 5);
        when(lookup.resolveLocation(warehouse.getId())).thenReturn(warehouse);
        when(lookup.resolveLocation(van.getId())).thenReturn(van);
        when(balanceRepository.findForUpdate(productId, warehouse.getId(), StockCondition.GOOD))
                .thenReturn(Optional.of(from));

        assertThatThrownBy(() -> service.createManual(new CreateStockMovementRequest(productId,
                warehouse.getId(), van.getId(), 30, StockCondition.GOOD, StockMovementType.TRANSFER,
                StockMovementRef.MANUAL, null, "Asia/Makassar"), actorId))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.STOCK_INSUFFICIENT));
        verify(movementRepository, never()).save(any());
        verify(cache, never()).bumpVersion(any());
    }

    @Test
    void tanpaLokasiAsalMaupunTujuanDitolakValidasi() {
        assertThatThrownBy(() -> service.createManual(new CreateStockMovementRequest(productId,
                null, null, 30, StockCondition.GOOD, StockMovementType.ADJUSTMENT,
                StockMovementRef.MANUAL, null, "Asia/Makassar"), actorId))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED));
    }
}
