package com.anekasnack.reporting.entity;

/** Aksi yang dicatat audit log (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum AuditAction {
    CREATE,
    UPDATE,
    DELETE,
    APPROVE,
    REJECT
}
