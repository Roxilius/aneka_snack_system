package com.anekasnack.master.client;

import java.util.UUID;

/**
 * Satu harga produk di dalam sebuah price code, untuk modul lain (§4.6).
 *
 * <p><b>Sengaja hanya tiga field.</b> Kode, nama, dan keterangan price code TIDAK ikut:
 * pemakai pertamanya adalah {@code GET /sync/pull} yang mengirimkannya ke perangkat
 * SALES, dan sales tidak memegang {@code price_code:read} (V003, UC-S-01 Alt Flow B).
 * Yang dibutuhkan aplikasi lapangan hanya angkanya beserta kunci pemasangannya; nama
 * golongan harga adalah struktur komersial yang tidak berhak dibaca di sana — dan begitu
 * ia ikut sekali, ia akan ikut selamanya.</p>
 *
 * <p>Baris yang ABSEN punya arti: produk tanpa baris di price code-nya memakai
 * {@code products.base_price} (§4.6 aturan 2). Karena itu daftar ini tidak boleh
 * dilengkapi dengan baris "harga dasar" buatan — pemanggil yang menerapkan fallback,
 * dan menambal lubangnya di sini akan menghapus satu-satunya tanda bahwa sebuah produk
 * memang tidak diberi harga khusus.</p>
 */
public record PriceCodeItemClientResponse(
        UUID priceCodeId,
        UUID productId,
        long price
) {
}
