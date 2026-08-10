package com.anekasnack.sales.entity;

/** Status invoice (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum InvoiceStatus {
    UNPAID,
    PARTIAL,
    PAID,
    VOID
}
