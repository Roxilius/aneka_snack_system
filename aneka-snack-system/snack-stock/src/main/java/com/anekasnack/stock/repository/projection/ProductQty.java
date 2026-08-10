package com.anekasnack.stock.repository.projection;

import java.util.UUID;

/**
 * Hasil agregasi qty per produk (JPQL constructor expression) — dipakai
 * query low-stock agar tidak mengembalikan {@code Object[]} mentah.
 */
public record ProductQty(UUID productId, long qty) {
}
