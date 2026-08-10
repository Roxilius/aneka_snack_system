package com.anekasnack.stock.entity;

/** Tipe lokasi stok (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum StockLocationType {
    WAREHOUSE,
    VAN,
    CARGO_IN_TRANSIT,
    CARGO_TITIP
}
