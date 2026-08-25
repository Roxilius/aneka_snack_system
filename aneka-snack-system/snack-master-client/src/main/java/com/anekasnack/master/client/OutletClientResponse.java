package com.anekasnack.master.client;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Potret outlet untuk modul lain — record standalone, tidak membocorkan
 * entity JPA. {@code status} berupa String nama enum
 * ({@code PENDING_APPROVAL} / {@code ACTIVE} / {@code INACTIVE}) karena
 * enum aslinya milik modul impl master.
 *
 * <p><b>Diperlebar 15 Agu 2026 (ADITIF) untuk {@code GET /sync/pull} (§15.1).</b>
 * Sebelumnya hanya {@code id}, {@code name}, {@code status} — cukup untuk melabeli
 * baris laporan, tidak cukup untuk MENGISI CACHE OFFLINE: sales membaca alamat outlet
 * di lapangan tanpa sinyal, dan paket sinkron yang hanya membawa nama menghasilkan
 * daftar kunjungan tanpa tujuan. Field baru ditambahkan di sini alih-alih lewat kontrak
 * kedua supaya tidak ada dua "potret outlet" yang tampak sama tapi berisi beda.</p>
 *
 * <p>{@code provinceName} ikut DIDENORMALISASI dengan sengaja: menyinkronkan tabel
 * provinsi tersendiri ke perangkat demi satu label bukan biaya yang dibayar apa pun.</p>
 *
 * <p><b>{@code priceCodeId} adalah ID TELANJANG, dan itu keputusan otorisasi.</b> Sales
 * tidak memegang {@code price_code:read} (V003, UC-S-01 Alt Flow B), jadi kode maupun
 * nama golongan harga TIDAK boleh ikut ke perangkatnya — yang dibutuhkan aplikasi hanya
 * kunci untuk memasangkan outlet dengan daftar harganya. {@code null} berarti outlet
 * memakai {@code products.base_price} untuk SELURUH produk (§4.6 aturan 3), bukan berarti
 * datanya gagal dibaca.</p>
 */
public record OutletClientResponse(
        UUID id,
        String code,
        String name,
        String address,
        String city,
        UUID provinceId,
        String provinceName,
        BigDecimal latitude,
        BigDecimal longitude,
        String status,
        UUID priceCodeId,
        String contactPhone,
        /**
         * Termin pembayaran dalam HARI (D3) — invoice mewarisinya sebagai {@code due_date}
         * saat terbit. 0 berarti tunai, jatuh tempo pada hari yang sama.
         *
         * <p>Ikut di kontrak ini, bukan ditanyakan lewat panggilan kedua: modul penjualan
         * sudah membaca outlet untuk memeriksa statusnya sebelum menerbitkan dokumen, dan
         * termin yang diambil terpisah berarti dua perjalanan ke modul master untuk satu
         * invoice.</p>
         */
        Integer paymentTermDays
) {
}
