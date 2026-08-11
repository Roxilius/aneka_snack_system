package com.anekasnack.sales.repository;

import java.util.UUID;

/**
 * Hasil agregat penjualan per produk (constructor expression JPQL).
 *
 * <p>Hanya id dan angka — nama produk milik modul master dan diambil pemanggil lewat
 * {@code ProductClient.getProducts} sekali untuk seluruh daftar, bukan per baris di sini
 * (conventions.md §3.5).</p>
 */
public record ProductSalesRow(UUID productId, long totalQty, long totalRevenue) {
}
