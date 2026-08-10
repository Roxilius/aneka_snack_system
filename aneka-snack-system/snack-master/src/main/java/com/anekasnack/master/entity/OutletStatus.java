package com.anekasnack.master.entity;

/** Status outlet (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum OutletStatus {
    PENDING_APPROVAL,
    ACTIVE,
    INACTIVE
}
