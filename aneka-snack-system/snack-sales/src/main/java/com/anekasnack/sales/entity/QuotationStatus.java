package com.anekasnack.sales.entity;

/** Status quotation (konsinyasi) (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum QuotationStatus {
    /** Konsinyasi berjalan — barangnya di toko, tagihannya belum terbit. */
    PENDING,
    /** Sudah menerbitkan invoice: direct sale sejak awal, atau konsinyasi yang di-balance. */
    SUCCESS,
    /**
     * Dibatalkan bersama kunjungannya (§7.4). Ditambahkan 21 Agu 2026 — janji itu sudah
     * tertulis di kontrak sejak lama, tetapi nilainya tak pernah ada di enum maupun CHECK,
     * jadi pembatalan akan gagal di database alih-alih di service.
     */
    VOID
}
