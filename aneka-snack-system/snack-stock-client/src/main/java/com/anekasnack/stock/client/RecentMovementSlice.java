package com.anekasnack.stock.client;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Satu baris riwayat pergerakan stok terbaru.
 *
 * <p>{@code movementType} dan {@code refType} tetap String meski {@link StockMovementType}
 * dan {@link StockMovementRef} kini ada di paket ini (dipindahkan 12 Agu 2026 agar modul
 * trip bisa MENYEBUT jenis mutasi yang diterbitkannya). Alasannya berubah, bentuknya
 * tidak: slice ini murni untuk DIPAJANG — nilainya diteruskan apa adanya ke
 * {@code WarehouseDashboardResponse.RecentMovement}, yang juga String. Menjadikannya enum
 * di sini hanya memindahkan {@code .name()} satu lapis ke atas.</p>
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
