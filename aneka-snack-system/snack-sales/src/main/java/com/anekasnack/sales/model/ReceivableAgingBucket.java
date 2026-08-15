package com.anekasnack.sales.model;

/**
 * Ember umur piutang — penyaring {@code GET /receivables/aging} (API_CONTRACT §13.1a,
 * PRD FR-AR-04).
 *
 * <p><b>Umurnya dihitung sejak {@code invoices.issued_at}, BUKAN sejak jatuh tempo.</b>
 * Perbedaannya bukan kosmetik: invoice bertempo 30 hari yang terbit 40 hari lalu baru
 * lewat 10 hari dari jatuh temponya, tetapi umurnya 40 hari — ia masuk
 * {@link #DAYS_31_60}, bukan {@link #DAYS_0_30}. Memakai jatuh tempo sebagai titik nol
 * membuat seluruh sebaran bergeser sebesar tempo yang berbeda-beda per outlet, sehingga
 * dua baris di ember yang sama bisa berumur ratusan hari berbeda.</p>
 *
 * <p>Enum, bukan {@code String}: nilainya menentukan cabang mana yang dibandingkan di
 * {@code HAVING}, jadi salah ketik harus ditolak Spring sebagai 400 di gerbang — bukan
 * lolos ke SQL lalu membalas daftar kosong yang terbaca sebagai "tidak ada piutang".</p>
 *
 * <p>Tinggal di {@code model/}, bukan {@code entity/} seperti {@code InvoiceStatus}: ia
 * tak pernah disimpan di kolom mana pun — hanya bahasa yang dipakai URL untuk menyebut
 * sebuah rentang yang dihitung saat dibaca.</p>
 */
public enum ReceivableAgingBucket {

    /** Umur 0–30 hari sejak terbit. */
    DAYS_0_30,

    /** Umur 31–60 hari sejak terbit. */
    DAYS_31_60,

    /** Umur 61–90 hari sejak terbit. */
    DAYS_61_90,

    /** Umur di atas 90 hari sejak terbit. */
    OVER_90
}
