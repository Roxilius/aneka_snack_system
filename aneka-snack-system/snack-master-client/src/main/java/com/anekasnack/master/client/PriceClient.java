package com.anekasnack.master.client;

import java.util.Collection;
import java.util.List;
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

    /**
     * Seluruh isi sekumpulan price code sekaligus — bahan {@code GET /sync/pull} (§15.1).
     *
     * <p><b>Kenapa ini ada padahal {@link #getEffectivePrice} sudah menjawab harga.</b>
     * Paket sinkron harus membekali perangkat untuk menjawab pertanyaan yang sama SAAT
     * OFFLINE, untuk setiap pasangan (outlet, produk) yang mungkin ditemui sales hari itu.
     * Memanggil {@code getEffectivePrice} sebanyak outlet × produk berarti ribuan
     * panggilan lintas modul per sinkron, dan bentuk hasilnya pun ribuan baris yang harus
     * melewati jaringan lapangan. Dikirim sebagai isi price code, jumlahnya kembali ke
     * ukuran aslinya: puluhan baris, sebab harga memang ditetapkan per GOLONGAN pelanggan,
     * bukan per toko (§4.6).</p>
     *
     * <p><b>BATCH sejak awal, tanpa versi per-satuan.</b> Pemanggilnya mengumpulkan
     * {@code priceCodeId} dari seluruh outlet yang ikut terkirim lalu bertanya SEKALI;
     * versi per-price-code akan menggoda dipakai di dalam perulangan outlet, dan itu N+1
     * lintas modul (conventions.md §3.5).</p>
     *
     * <p><b>Aturan fallback §4.6 TIDAK ikut dikirim dan TIDAK berubah.</b> Yang keluar
     * dari sini hanya harga yang benar-benar tercatat; produk yang tidak punya baris
     * memakai {@code products.base_price}, dan outlet tanpa price code memakai harga dasar
     * untuk seluruh produk. Server tetap satu-satunya kebenaran aturan itu — perangkat
     * hanya menerapkannya ulang saat tak ada sinyal untuk bertanya.</p>
     *
     * <p>Item milik produk yang sudah di-soft-delete TIDAK ikut. Price code yang tidak
     * dikenal atau kosong cukup absen dari hasil; koleksi kosong menghasilkan daftar
     * kosong, bukan galat (pola {@code ProductClient.getProducts}).</p>
     */
    List<PriceCodeItemClientResponse> itemsByPriceCodes(Collection<UUID> priceCodeIds);
}
