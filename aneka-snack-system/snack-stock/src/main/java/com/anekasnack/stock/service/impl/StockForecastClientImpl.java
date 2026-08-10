package com.anekasnack.stock.service.impl;

import com.anekasnack.stock.client.StockForecastClient;
import com.anekasnack.stock.repository.StockBalanceRepository;
import com.anekasnack.stock.repository.StockMovementRepository;
import com.anekasnack.stock.repository.projection.ProductQty;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Implementasi kontrak stok untuk forecast (pola {@code ProductServiceImpl} yang juga
 * meng-implement {@code ProductClient}).
 *
 * <p>Ditaruh di modul PEMILIK datanya, dan hanya membaca tabelnya sendiri. Modul
 * reporting memanggil interface-nya — bukan menjoin {@code stock_balances} lewat view —
 * supaya forecast tetap benar bila stok kelak pindah ke schema atau service tersendiri.</p>
 */
@Service
@RequiredArgsConstructor
public class StockForecastClientImpl implements StockForecastClient {

    private final StockBalanceRepository balanceRepository;
    private final StockMovementRepository movementRepository;

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Long> sellableQtyByProduct(Collection<UUID> productIds) {
        if (productIds == null || productIds.isEmpty()) {
            return Map.of();
        }
        return toMap(balanceRepository.sumSellableQtyByProduct(productIds));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Long> outflowQtyByProduct(Collection<UUID> productIds, LocalDate since) {
        if (productIds == null || productIds.isEmpty()) {
            return Map.of();
        }
        // Rentang dihitung dari AWAL hari `since` agar hasilnya tidak bergeser
        // tergantung jam permintaan datang.
        return toMap(movementRepository.sumOutflowQtyByProduct(productIds, since.atStartOfDay()));
    }

    /** Produk tanpa baris sama sekali sengaja TIDAK muncul — pemanggil memperlakukannya nol. */
    private static Map<UUID, Long> toMap(Collection<ProductQty> rows) {
        return rows.stream().collect(Collectors.toMap(ProductQty::productId, ProductQty::qty));
    }
}
