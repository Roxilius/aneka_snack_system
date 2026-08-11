package com.anekasnack.stock.client;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Satu baris riwayat pergerakan stok terbaru.
 *
 * <p>{@code movementType} dan {@code refType} berupa String nama enum, bukan enum-nya:
 * {@code StockMovementType} dan {@code StockMovementRef} milik modul impl
 * {@code snack-stock} dan tidak boleh bocor keluar — pola yang sama dengan
 * {@code OutletClientResponse.status}.</p>
 *
 * <p>Nama produk tidak ikut (milik modul master) — pemanggil melabelinya lewat
 * {@code ProductClient.getProducts} sekali untuk seluruh daftar.</p>
 *
 * @param createdTz zona (id IANA) tempat mutasi dicatat; {@code createdAt} UTC.
 *                  Perpindahan stok terjadi di mana saja, jadi zonanya tidak bisa
 *                  diasumsikan gudang pusat.
 */
public record RecentMovementSlice(
        UUID id,
        UUID productId,
        int qty,
        String movementType,
        String refType,
        LocalDateTime createdAt,
        String createdTz
) {
}
