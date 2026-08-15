package com.anekasnack.sales.model;

/**
 * Rekap {@code GET /receivables/aging} (API_CONTRACT §13.1a).
 *
 * <p><b>Dihitung DATABASE atas SELURUH hasil filter, bukan atas halaman yang tampil.</b>
 * Ini titik yang paling mudah salah di endpoint berhalaman ber-rekap — alasan yang sama
 * sudah dicatat di {@link FocListSummary}: perusahaan dengan 300 outlet berpiutang akan
 * melaporkan angka 20 baris pertama saja, dan tak ada yang terlihat salah di layar sebab
 * jumlahnya memang cocok dengan baris yang terlihat. Layar karena itu DILARANG
 * menjumlahkannya ulang dari {@code content}.</p>
 *
 * <p>Membawa keempat ember dengan bentuk yang sama seperti
 * {@link ReceivableAgingResponse.Buckets} supaya kartu ringkasan dan kolom baris bisa
 * dirender komponen yang sama. Tidak memakai kelas itu sendiri karena rekapnya membawa
 * dua angka tambahan ({@code outletCount}, {@code totalOutstanding}) yang tak punya arti
 * pada satu baris.</p>
 *
 * <p>{@code outletCount} mencacah outlet yang MASIH punya tagihan beredar dan lolos
 * saringan — bukan jumlah seluruh outlet. Outlet yang lunas tidak pernah jadi baris
 * (UC-O-20 E1), jadi angka ini adalah "berapa banyak pekerjaan penagihan", bukan "berapa
 * banyak pelanggan".</p>
 */
public record ReceivableAgingSummary(
        int outletCount,
        long totalOutstanding,
        long days0To30,
        long days31To60,
        long days61To90,
        long over90
) {
}
