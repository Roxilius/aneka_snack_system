package com.anekasnack.master.client;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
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
     * Harga produk pada penjualan WALK-IN — pembeli perorangan di depan van (26 Agu 2026).
     *
     * <p><b>Kenapa ia method TERSENDIRI dan bukan {@code getEffectivePrice(null, ...)}.</b>
     * Walk-in tak punya outlet sama sekali, jadi tidak ada baris yang bisa ditanyai price
     * code-nya. Menerima {@code null} pada method di atas akan membuat pemanggil yang
     * KEHILANGAN {@code outletId} karena cacat — bukan karena ini walk-in — diam-diam
     * dihargai sebagai penjualan di van, dan selisihnya tercetak di struk yang sudah
     * dipegang pembeli.</p>
     *
     * <p>Sumbernya price code AKTIF ber-{@code code} <b>"Walk-In"</b>, dan aturan §4.6 tetap
     * berlaku apa adanya: produk yang tak terdaftar di dalamnya memakai {@code base_price}.
     * Price code itu sendiri boleh tidak ada — dihapus atau dinonaktifkan owner — dan
     * keadaannya dijawab {@code base_price} juga, <b>bukan</b> galat: satu penghapusan di
     * layar price code tidak boleh menghentikan seluruh penjualan di van. Implementasi WAJIB
     * mencatatnya sebagai log WARN, sebab harga yang turun diam-diam ke harga dasar tidak
     * terlihat salah di layar mana pun.</p>
     *
     * @return harga dalam Rupiah utuh
     * @throws RuntimeException bila product tidak ditemukan
     */
    long getWalkInPrice(UUID productId);

    /**
     * Id price code walk-in — bahan {@code GET /sync/pull} (§15.1).
     *
     * <p>Ada karena perangkat meresolusi harga SENDIRI saat offline
     * ({@code createPriceResolver} di {@code @anekasnack/calc}), dan resolver itu bertanya
     * memakai {@code priceCodeId}. Penandanya di sini adalah {@code code}, yang tidak ikut
     * terkirim di {@code priceCodeItems} — jadi tanpa method ini perangkat memegang
     * harganya tetapi tidak tahu yang mana miliknya.</p>
     *
     * <p>{@code Optional.empty()} bila price code itu memang tidak ada; pemanggil
     * menerjemahkannya menjadi "pakai harga dasar", sejalan dengan {@link #getWalkInPrice}.</p>
     */
    Optional<UUID> walkInPriceCodeId();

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

    /**
     * Daftar golongan harga AKTIF beserta labelnya — bahan {@code GET /sync/pull} (§15.1),
     * ditambahkan 2 Sep 2026 bersama pendaftaran outlet dari lapangan (UC-S-05).
     *
     * <p><b>Bukan duplikat {@link #itemsByPriceCodes}.</b> Yang itu mengirim HARGA per
     * (price code, produk) supaya perangkat bisa menghitung harga offline; yang ini
     * mengirim NAMA supaya sales bisa MEMILIH sebuah golongan saat mendaftarkan outlet.
     * Menyatukannya berarti mengirim seluruh daftar harga hanya demi mengisi satu dropdown,
     * atau — arah sebaliknya — memaksa layar menebak nama golongan dari id.</p>
     *
     * <p><b>Ini BUKAN pelonggaran izin {@code price_code:read}.</b> Sales tetap tidak boleh
     * memanggil {@code GET /price-codes}; daftar ini ikut muatan sinkron yang lingkupnya
     * sudah ditetapkan server. Keputusan V003 yang mencabut {@code price_code} dari
     * SALES_STAFF tetap berlaku apa adanya.</p>
     *
     * <p>Golongan nonaktif tidak ikut: ia tidak boleh lagi dipilih pada outlet baru, dan
     * yang menghitung harga outlet LAMA adalah {@link #itemsByPriceCodes} — bukan daftar
     * ini.</p>
     */
    List<PriceCodeClientResponse> listActivePriceCodes();
}
