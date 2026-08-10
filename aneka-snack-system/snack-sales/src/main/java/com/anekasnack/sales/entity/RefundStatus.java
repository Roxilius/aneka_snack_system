package com.anekasnack.sales.entity;

/** Status refund (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum RefundStatus {
    PENDING_APPROVAL,
    APPROVED,
    REJECTED
}
