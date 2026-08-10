package com.anekasnack.trip.entity;

/** Kategori pengeluaran trip (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum ExpenseCategory {
    FUEL,
    FOOD,
    TOLL,
    PARKING,
    LODGING,
    CIGARETTE,
    OTHER
}
