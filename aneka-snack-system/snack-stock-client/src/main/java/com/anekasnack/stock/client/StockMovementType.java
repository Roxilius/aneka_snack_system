package com.anekasnack.stock.client;

/**
 * Tipe pergerakan stok (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint).
 *
 * <p>Ada di modul {@code -client}, bukan di {@code snack-stock/entity}, sejak modul trip
 * mulai menerbitkan mutasi sendiri lewat {@link StockClient}. Pemanggil harus bisa
 * MENYEBUT jenis mutasi yang diminta — muat van adalah {@code TRANSFER}, bukan sesuatu
 * yang boleh ditebak modul stok. Alternatifnya, menerima String, memindahkan salah ketik
 * dari waktu kompilasi ke 500 saat runtime. Preseden yang sama sudah dipakai
 * {@link StockCondition}.</p>
 */
public enum StockMovementType {
    IN,
    OUT,
    ADJUSTMENT,
    TRANSFER
}
