package com.anekasnack.reporting.entity;

/** Status bulk import (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum BulkImportStatus {
    DRAFT,
    CONFIRMED,
    FAILED,
    CANCELED
}
