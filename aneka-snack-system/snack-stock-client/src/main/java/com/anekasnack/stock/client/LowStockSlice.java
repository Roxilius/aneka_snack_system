package com.anekasnack.stock.client;

import java.util.UUID;

/**
 * Produk yang stok GOOD di gudangnya sudah di bawah ambangnya sendiri.
 *
 * <p>{@code name} dan {@code threshold} sebenarnya milik modul master, tapi ikut di sini
 * karena aturan "di bawah ambang" HANYA bisa dievaluasi setelah keduanya dipertemukan —
 * dan pertemuan itu sudah terjadi sekali di {@code StockBalanceService.lowStock()}.
 * Memaksa pemanggil merakitnya ulang berarti aturan yang sama ditulis di dua tempat, dan
 * yang kedua pasti menyimpang cepat atau lambat.</p>
 */
public record LowStockSlice(UUID productId, String name, int qty, int threshold) {
}
