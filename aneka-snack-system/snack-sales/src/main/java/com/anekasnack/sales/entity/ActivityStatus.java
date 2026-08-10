package com.anekasnack.sales.entity;

/** Status kunjungan outlet (activity) (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum ActivityStatus {
    STARTED,
    COMPLETED,
    CANCELED
}
