package com.anekasnack.notification.entity;

/** Tipe notifikasi in-app (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum NotificationType {
    OUTLET_PENDING,
    REFUND_PENDING,
    LOW_STOCK,
    TRIP_SYNC_ERROR,
    OVERDUE_RECEIVABLE,
    TOPUP_PENDING,
    GENERIC
}
