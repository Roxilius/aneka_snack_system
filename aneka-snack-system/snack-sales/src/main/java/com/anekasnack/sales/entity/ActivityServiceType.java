package com.anekasnack.sales.entity;

/**
 * Hasil kunjungan, dipilih sales saat check-in (DB_SCHEMA katalog enum; disimpan
 * VARCHAR + CHECK constraint). Ortogonal terhadap {@link ActivityKind}.
 *
 * <p>Ditambahkan 12 Agu 2026 untuk memisahkan dua hal yang sebelumnya tercampur.
 * Dulu "outlet tutup" direkam dengan check-in lalu cancel — dan itu keliru: outlet tutup
 * adalah <b>hasil kunjungan yang sah dan benar-benar terjadi</b>, sedangkan
 * {@code CANCELED} bermakna "catatan ini keliru, tiadakan". Menyatukan keduanya membuat
 * satu status memikul dua arti, sehingga owner tak bisa membedakan sales yang mendatangi
 * outlet tertutup dari sales yang salah input lalu membatalkan. Sekarang cancel
 * <b>murni</b> untuk pembatalan.</p>
 */
public enum ActivityServiceType {

    /** Kunjungan berjalan sebagaimana mestinya; transaksi boleh dicatat. */
    NORMAL,

    /**
     * Outlet tertutup saat didatangi. Activity langsung {@code COMPLETED} (tak ada yang
     * perlu di-checkout) dan <b>tidak boleh punya transaksi apa pun</b> — tanpa quotation,
     * retur, FOC, maupun receipt.
     *
     * <p>Sales yang kembali sore harinya membuat activity BARU ber-{@code NORMAL}; satu
     * outlet memang boleh punya beberapa activity dalam satu trip (FR-ACT-04). Karena itu
     * "berapa outlet dikunjungi" harus dihitung sebagai outlet BERBEDA yang punya minimal
     * satu activity {@code NORMAL} + {@code COMPLETED}, bukan jumlah baris activity.</p>
     */
    CLOSED
}
