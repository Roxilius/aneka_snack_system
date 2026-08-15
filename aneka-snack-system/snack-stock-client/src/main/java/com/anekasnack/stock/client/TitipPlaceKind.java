package com.anekasnack.stock.client;

/**
 * Jenis tempat titip barang (API_CONTRACT §6.4 — {@code titipPlace.type}).
 *
 * <p>Ada di {@code -client} karena yang MEMBUAT lokasi titip adalah modul stok
 * ({@code StockClient.findOrCreateTitipLocation}) sementara yang TAHU jenisnya adalah
 * modul trip. Nilainya disimpan di {@code stock_locations.metadata} sebagai
 * {@code {"kind":"..."}}, bukan sebagai kolom tersendiri: ia keterangan tempat, dan
 * menambah kolom untuk itu memaksa setiap tipe lokasi lain ikut memilikinya kosong.</p>
 */
public enum TitipPlaceKind {
    /** Loket ekspedisi cargo. */
    LOKET,
    /** Outlet pelanggan yang bersedia menampung — TETAP bukan konsinyasi (barang tidak dijual). */
    OUTLET,
    /** Tempat arbitrer: rumah kenalan, warung, pos. */
    OTHER
}
