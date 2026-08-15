package com.anekasnack.stock.client;

/**
 * Sumber/referensi pergerakan stok (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK
 * constraint).
 *
 * <p>Ikut pindah ke {@code -client} bersama {@link StockMovementType}: separuh nilainya
 * ({@code VAN_LOADING}, {@code CARGO_SHIPMENT}, {@code CARGO_PICKUP}, {@code CARGO_TITIP},
 * {@code QUOTATION}, {@code RETURN}, {@code FOC}, {@code SWAP}) justru menggambarkan
 * dokumen milik modul LAIN. Modul stok tidak mungkin menentukannya sendiri — yang tahu
 * mutasi ini lahir dari dokumen apa adalah penerbitnya.</p>
 */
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
