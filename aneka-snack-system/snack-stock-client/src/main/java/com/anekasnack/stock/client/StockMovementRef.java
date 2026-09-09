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
    /**
     * Gerakan yang MEMBALIK isi sebuah kunjungan yang dibatalkan (§7.4, UC-S-08).
     *
     * <p>{@code refId} menunjuk ACTIVITY-nya, bukan dokumen anak yang dibalik: satu
     * pembatalan membalik slip, balance, FOC, dan swap sekaligus, dan yang dicari pembaca
     * riwayat adalah kejadian pembatalannya — bukan potongan-potongannya.</p>
     *
     * <p><b>Sengaja bukan meminjam ref dokumen asalnya dengan arah dibalik.</b> Sepasang
     * {@code QUOTATION} yang berlawanan arah terlihat persis seperti dua pengiriman biasa,
     * dan gudang yang menelusuri selisih saat opname harus memeriksa waktunya satu per satu
     * untuk menyadari bahwa yang kedua adalah pembatalan.</p>
     */
    ACTIVITY_CANCEL,
    MANUAL
}
