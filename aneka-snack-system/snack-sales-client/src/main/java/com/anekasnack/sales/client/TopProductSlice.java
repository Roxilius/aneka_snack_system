package com.anekasnack.sales.client;

import java.util.UUID;

/**
 * Satu baris produk terlaris — hanya ANGKA, tanpa nama produk.
 *
 * <p>Nama sengaja tidak ikut: ia milik modul master, dan mengambilnya di sini berarti
 * {@code snack-sales} memanggil {@code ProductClient} untuk data yang tidak dipakainya
 * sendiri. Pemanggil melabeli sendiri lewat {@code ProductClient.getProducts} (batch).</p>
 */
public record TopProductSlice(UUID productId, long totalQty, long totalRevenue) {
}
