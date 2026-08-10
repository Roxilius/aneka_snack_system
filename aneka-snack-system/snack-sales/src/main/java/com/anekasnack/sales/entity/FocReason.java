package com.anekasnack.sales.entity;

/** Alasan pemberian FOC (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum FocReason {
    SAMPLE,
    PROMO,
    BONUS,
    COMPLAINT_COMPENSATION,
    OTHER
}
