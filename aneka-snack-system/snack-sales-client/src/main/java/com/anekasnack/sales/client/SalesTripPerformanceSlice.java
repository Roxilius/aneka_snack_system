package com.anekasnack.sales.client;

/**
 * Agregat penjualan SATU trip pada sebuah periode — melabeli baris daftar trip di halaman
 * drill-down performa sales (API_CONTRACT §2.2).
 *
 * <p><b>Kenapa bukan {@link TripSalesTotals} yang sudah ada.</b> Yang di sana menggambarkan
 * trip secara UTUH tanpa batas waktu, sebab ia dasar rekonsiliasi setoran saat trip ditutup
 * (§6.1) — setoran menghitung seluruh uang trip itu, bukan sepotong periode. Yang di sini
 * hidup di dalam sebuah LAPORAN PERIODE: angkanya harus berjumlah sama dengan KPI di atas
 * tabelnya, dan itu hanya benar bila baris trip menyaring jendela waktu yang sama. Trip
 * lapangan kerap melintasi pergantian bulan, jadi kedua angka itu memang berbeda — dan
 * memakai yang salah menghasilkan tabel yang jumlah kolomnya tidak cocok dengan
 * ringkasannya, tanpa satu pun galat.</p>
 *
 * <p>Hanya dua angka, bukan empat seperti {@link TripSalesTotals}: tunai/transfer adalah
 * urusan setoran, dan piutang adalah SALDO yang tidak boleh dipotong periode (§14.5).</p>
 *
 * @param totalSales   Σ nilai invoice trip ini pada periode, tanpa yang {@code VOID}.
 * @param invoiceCount cacah invoice yang membentuknya — dari query yang sama.
 */
public record SalesTripPerformanceSlice(long totalSales, int invoiceCount) {

    /** Trip yang belum menerbitkan invoice pada periode itu — bukan galat, melainkan trip baru. */
    public static SalesTripPerformanceSlice empty() {
        return new SalesTripPerformanceSlice(0L, 0);
    }
}
