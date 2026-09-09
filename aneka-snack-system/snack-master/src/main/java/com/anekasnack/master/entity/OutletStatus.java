package com.anekasnack.master.entity;

/**
 * Status outlet (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint).
 *
 * <p><b>{@code PENDING_APPROVAL} DICABUT (2 Sep 2026).</b> Persetujuan owner atas outlet
 * baru dihapus seluruhnya: outlet yang didaftarkan sales adalah kedai di daerah tanpa
 * jaringan, dan koordinasinya sudah terjadi di luar sistem (telepon/WA ke owner) SEBELUM
 * form dibuka. Gerbang persetujuan karena itu tidak menambah kendali apa pun — ia hanya
 * menahan sales yang sedang berdiri di depan toko, di tempat yang justru tak punya sinyal
 * untuk meminta persetujuan itu. Outlet lahir {@code ACTIVE} dan langsung bisa dikunjungi.
 * Outlet yang keliru dibereskan lewat Ubah/Nonaktifkan/Hapus milik owner.</p>
 */
public enum OutletStatus {
    ACTIVE,
    INACTIVE
}
