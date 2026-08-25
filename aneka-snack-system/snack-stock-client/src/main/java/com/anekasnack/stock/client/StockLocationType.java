package com.anekasnack.stock.client;

/**
 * Tipe lokasi stok: gudang, van sales, cargo in-transit, atau loket titip cargo
 * (DB_SCHEMA katalog enum).
 *
 * <p>Ada di {@code -client} karena modul pemanggil harus bisa MEMERIKSA tipenya sebelum
 * bertindak: {@code POST /trips} wajib menolak {@code vanLocationId} yang ternyata gudang,
 * dan muat van wajib menolak lokasi asal yang ternyata van. Tanpa enum ini pemeriksaan itu
 * hanya bisa dilakukan dengan membandingkan String, atau tidak dilakukan sama sekali.</p>
 */
public enum StockLocationType {
    WAREHOUSE,
    VAN,
    CARGO_IN_TRANSIT,
    CARGO_TITIP,
    /**
     * Barang yang sedang berada DI SEBUAH TOKO (D2, 21 Agu 2026) — konsinyasi yang belum
     * tertagih maupun direct sale yang belum di-balance.
     *
     * <p>Lahir on-demand per outlet, bukan didaftarkan lebih dulu. Tanpa tipe ini, barang
     * yang keluar van lenyap dari ledger lalu muncul kembali entah dari mana saat diretur —
     * dan pertanyaan "berapa barang kita yang sedang ada di toko orang" tak punya satu pun
     * jawaban.</p>
     */
    OUTLET
}
