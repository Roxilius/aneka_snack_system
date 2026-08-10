package com.anekasnack.stock.client;

/**
 * Kondisi fisik stok (DB_SCHEMA katalog enum).
 * Dipakai lintas modul: stock (movement, balance, opname),
 * trip (van loading, opname akhir), sales (stock return, refund item).
 */
public enum StockCondition {
    GOOD,
    /** Out of Best Before — melewati tanggal baik-dikonsumsi, belum rusak. */
    OBBF,
    SPOILED
}
