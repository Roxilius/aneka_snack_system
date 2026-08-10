package com.anekasnack.master.client;

import java.util.UUID;

/**
 * Kontrak harga efektif untuk modul penjualan (FR-PRICE-01).
 *
 * <p>Aturannya, sejak harga ditetapkan lewat PRICE CODE (daftar harga bernama per
 * golongan pelanggan, §4.6):</p>
 * <ol>
 *   <li>outlet punya price code DAN produknya terdaftar di sana → harga price code;</li>
 *   <li>outlet punya price code tapi produknya tidak terdaftar → {@code base_price}
 *       (isi price code memang boleh sebagian);</li>
 *   <li>outlet tanpa price code → {@code base_price} untuk seluruh produk.</li>
 * </ol>
 *
 * <p>Tanda tangannya SENGAJA tidak berubah saat model harga berganti dari "harga per
 * pasangan (outlet, produk)" ke price code: yang ditanyakan modul penjualan tetap sama
 * — berapa harga produk X di outlet Y — dan bagaimana angka itu diperoleh bukan
 * urusannya.</p>
 */
public interface PriceClient {

    /**
     * @return harga dalam Rupiah utuh
     * @throws RuntimeException bila outlet atau product tidak ditemukan
     */
    long getEffectivePrice(UUID outletId, UUID productId);
}
