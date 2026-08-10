package com.anekasnack.stock.entity;

/** Tipe pergerakan stok (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum StockMovementType {
    IN,
    OUT,
    ADJUSTMENT,
    TRANSFER
}
