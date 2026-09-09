package com.anekasnack.stock.client;

import java.util.UUID;

/**
 * Saldo stok satu (lokasi, produk, kondisi) — sheet Saldo pada Laporan Stok (UC-O-26 §19).
 *
 * <p><b>Kondisi tidak dilipat.</b> {@code GOOD}, {@code OBBF}, dan {@code SPOILED} berdiri
 * sebagai baris sendiri-sendiri, sebab yang dicari pembaca laporan stok justru berapa yang
 * masih bisa dijual — dan satu angka gabungan melaporkan barang rusak sebagai persediaan.</p>
 */
public record BalanceExportRow(
        UUID locationId,
        String locationType,
        UUID productId,
        String condition,
        int qty
) {
}
