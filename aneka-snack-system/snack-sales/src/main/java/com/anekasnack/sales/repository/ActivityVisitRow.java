package com.anekasnack.sales.repository;

/**
 * Dua angka kunjungan lapangan untuk sekumpulan trip: berapa outlet UNIK yang dilayani, dan
 * berapa lama rata-rata satu kunjungan berlangsung.
 *
 * <p>Projection INTERFACE, bukan {@code record}: barisnya lahir dari query native, dan
 * constructor expression hanya tersedia untuk JPQL. Nama getter mengikuti alias kolom di
 * query.</p>
 *
 * <p><b>Kenapa native.</b> Selisih dua timestamp tidak punya bentuk yang portabel di JPQL,
 * dan {@code COUNT(DISTINCT …)} bersama {@code AVG(…)} atas selisih itu harus lahir dari
 * SATU pemindaian: keduanya menyaring baris yang sama persis
 * ({@code kind = 'OUTLET_VISIT'} + {@code service_type = 'NORMAL'} +
 * {@code status = 'COMPLETED'}), dan dua query berarti dua kali memindai
 * {@code sales.activities} untuk pertanyaan yang sama.</p>
 */
public interface ActivityVisitRow {

    /**
     * Cacah outlet unik. Selalu berupa angka — {@code COUNT} atas himpunan kosong adalah 0,
     * bukan null.
     *
     * <p>{@code COUNT(DISTINCT outlet_id)} melewati baris ber-{@code outlet_id} null dengan
     * sendirinya, jadi walk-in tidak pernah ikut tercacah (K14) tanpa perlu predikat
     * tambahan yang bisa lupa ditulis.</p>
     */
    long getVisitedOutlets();

    /**
     * Rata-rata lama kunjungan dalam DETIK, atau {@code null} bila tidak ada satu pun
     * kunjungan selesai yang bisa dirata-ratakan.
     *
     * <p>Detik, bukan menit, supaya pembulatan terjadi SEKALI di service — merata-ratakan
     * angka yang sudah dibulatkan menggeser hasilnya.</p>
     *
     * <p>{@code AVG} melewati baris yang nilainya null, sehingga kunjungan yang belum punya
     * {@code completed_at} otomatis tidak ikut, dan hasilnya null ketika tak satu pun
     * memenuhi syarat. Null itu MAKNA, bukan kegagalan: pemanggil menerjemahkannya menjadi
     * {@code avgActivityDurationMinutes = null}, yang berbeda dari 0 menit.</p>
     */
    Double getAvgDurationSeconds();
}
