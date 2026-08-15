package com.anekasnack.stock.service.impl;

import com.anekasnack.stock.client.LowStockSlice;
import com.anekasnack.stock.client.MovementCounts;
import com.anekasnack.stock.client.RecentMovementSlice;
import com.anekasnack.stock.client.StockDashboardClient;
import com.anekasnack.stock.entity.StockMovement;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.stock.repository.StockBalanceRepository;
import com.anekasnack.stock.repository.StockMovementRepository;
import com.anekasnack.stock.repository.projection.MovementTypeCount;
import com.anekasnack.stock.repository.projection.ProductQty;
import com.anekasnack.stock.service.StockBalanceService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Implementasi kontrak stok untuk dashboard (pola {@code StockForecastClientImpl}).
 *
 * <p>Ditaruh di modul PEMILIK datanya dan hanya membaca tabelnya sendiri. Modul reporting
 * memanggil interface-nya — bukan menjoin {@code stock_balances}/{@code stock_movements}
 * lewat view — supaya dashboard tetap benar bila stok kelak pindah ke schema atau service
 * tersendiri.</p>
 */
@Service
@RequiredArgsConstructor
public class StockDashboardClientImpl implements StockDashboardClient {

    private final StockBalanceService stockBalanceService;
    private final StockBalanceRepository balanceRepository;
    private final StockMovementRepository movementRepository;

    /**
     * Mendelegasikan ke {@code StockBalanceService}, BUKAN mengulang perbandingan
     * qty &lt; ambang di sini: aturan low-stock harus punya satu tempat, dan lewat jalur
     * ini cache Redis-nya ({@code StockDataCache}) ikut terpakai alih-alih dilewati.
     */
    @Override
    @Transactional(readOnly = true)
    public List<LowStockSlice> lowStock() {
        return stockBalanceService.lowStock().stream()
                .map(i -> new LowStockSlice(i.productId(), i.name(), i.qty(), i.threshold()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Long> goodQtyInWarehouseByProduct() {
        return balanceRepository.sumGoodQtyPerProductInWarehouse().stream()
                .collect(Collectors.toMap(ProductQty::productId, ProductQty::qty));
    }

    @Override
    @Transactional(readOnly = true)
    public MovementCounts movementCountsBetween(Instant from, Instant to) {
        Map<StockMovementType, Long> byType = new EnumMap<>(StockMovementType.class);
        for (MovementTypeCount row : movementRepository.countByTypeBetween(utc(from), utc(to))) {
            byType.put(row.movementType(), row.total());
        }
        // Tipe yang tak muncul di hasil group by berarti nol kejadian, bukan data hilang.
        return new MovementCounts(
                count(byType, StockMovementType.IN),
                count(byType, StockMovementType.OUT),
                count(byType, StockMovementType.ADJUSTMENT));
    }

    @Override
    @Transactional(readOnly = true)
    public List<RecentMovementSlice> recentMovements(int limit) {
        if (limit <= 0) {
            return List.of();
        }
        // Memakai `search` yang sudah ada dengan seluruh filter null — daripada menambah
        // query kedua yang harus ikut dirawat setiap kali kolomnya berubah.
        List<StockMovement> rows = movementRepository
                .search(null, null, null, null, null,
                        PageRequest.of(0, limit, Sort.by(Sort.Direction.DESC, "createdAt")))
                .getContent();
        return rows.stream()
                .map(m -> new RecentMovementSlice(m.getId(), m.getProductId(), m.getQty(),
                        m.getMovementType().name(), m.getRefType().name(), m.getCreatedAt(),
                        m.getCreatedTz()))
                .toList();
    }

    private static int count(Map<StockMovementType, Long> byType, StockMovementType type) {
        return byType.getOrDefault(type, 0L).intValue();
    }

    /**
     * Kolom {@code created_at} bertipe {@code timestamp without time zone} berisi UTC
     * (DB_SCHEMA §1), jadi batasnya diubah ke jam dinding UTC.
     *
     * <p>Hanya benar selama JVM berjalan di UTC — Hibernate mem-bind parameter
     * {@code LocalDateTime} lewat zona JVM. {@code UtcTimeZoneVerifier} menolak boot bila
     * zonanya bukan UTC; lihat {@code StockMovementRepository.countByTypeBetween}.</p>
     */
    private static LocalDateTime utc(Instant instant) {
        return LocalDateTime.ofInstant(instant, ZoneOffset.UTC);
    }
}
