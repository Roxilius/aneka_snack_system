package com.anekasnack.sales.entity;

/**
 * Status bukti terima pembayaran (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint).
 *
 * <p>Ditambahkan 12 Agu 2026. Sebelumnya {@code receipts} sama sekali tidak punya status:
 * sekali tertulis ia permanen, sehingga receipt yang SALAH INPUT tidak punya jalan koreksi
 * mana pun. Memakai refund sebagai gantinya keliru — ia mengarang kejadian "pelanggan bayar
 * lalu kami kembalikan" yang tak pernah terjadi. (Refund sendiri dicabut 14 Agu 2026;
 * VOID inilah satu-satunya jalan koreksi uang masuk yang tersisa.)</p>
 */
public enum ReceiptStatus {

    /** Penerimaan yang berlaku. Hanya yang ACTIVE ikut perhitungan uang. */
    ACTIVE,

    /**
     * Dibatalkan lewat {@code POST /receipts/{id}/void} ({@code receipt:void}, Owner).
     *
     * <p>Void bersifat LUNAK: baris receipt beserta alokasinya TIDAK pernah dihapus.
     * Ini uang; jejak bahwa sebuah penerimaan pernah dicatat lalu dibatalkan justru
     * bagian yang harus bertahan. Yang wajib mengabaikan receipt VOID adalah perhitungan
     * uang (ringkasan penjualan, piutang, setoran trip) — bukan daftar & audit.</p>
     */
    VOID
}
