package com.anekasnack.trip.entity;

/** Status titip barang (parkir stok) — OPEN sampai semua item terambil (DB_SCHEMA §3.12.2). */
public enum StockTitipStatus {
    OPEN,
    PICKED_UP
}
