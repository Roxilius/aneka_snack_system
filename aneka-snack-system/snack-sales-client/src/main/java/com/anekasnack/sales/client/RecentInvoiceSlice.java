package com.anekasnack.sales.client;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Invoice terbaru dalam bentuk ringkas untuk kartu "Transaksi Terakhir".
 *
 * <p>{@code outletId} BOLEH null — penjualan walk-in tidak menunjuk outlet mana pun
 * (DB_SCHEMA §3.7). Pemanggil harus menyiapkan label untuk kasus itu, bukan
 * mengasumsikan setiap invoice punya outlet.</p>
 *
 * <p>Nama outlet tidak ikut di sini (milik modul master) — pemanggil melabelinya lewat
 * {@code OutletClient.getOutlets} sekali untuk seluruh daftar, bukan per baris.</p>
 *
 * @param createdTz zona (id IANA) tempat invoice dibuat; {@code issuedAt} UTC. Ikut di
 *                  sini karena kartu "Transaksi Terakhir" memajang JAM-nya: tanpa zona,
 *                  invoice yang dibuat di WITA/WIT tampil meleset dari struknya.
 */
public record RecentInvoiceSlice(
        UUID id,
        String docNo,
        UUID outletId,
        long totalAmount,
        LocalDateTime issuedAt,
        String createdTz
) {
}
