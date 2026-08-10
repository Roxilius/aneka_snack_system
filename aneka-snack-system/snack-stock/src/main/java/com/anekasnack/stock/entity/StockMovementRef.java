package com.anekasnack.stock.entity;

/** Sumber/referensi pergerakan stok (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum StockMovementRef {
    PRODUCTION,
    VAN_LOADING,
    CARGO_SHIPMENT,
    CARGO_PICKUP,
    CARGO_TITIP,
    QUOTATION,
    RETURN,
    OPNAME_ADJUSTMENT,
    FOC,
    SWAP,
    MANUAL
}
