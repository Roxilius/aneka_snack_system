package com.anekasnack.sales.client;

/**
 * Agregat penjualan SATU grup trip pada sebuah periode — bahan satu baris tabel performa
 * sales (API_CONTRACT §2.1).
 *
 * <p><b>Tanpa {@code expenseTotal} dan {@code marginTrip}.</b> Biaya perjalanan milik modul
 * trip ({@code trip.trip_expenses}), dan marginnya adalah selisih dua modul. Menghitungnya
 * di sini memaksa modul penjualan tahu soal biaya trip — persis kopling yang sudah ditolak
 * pada KPI "kas belum disetor" ({@code SalesDashboardClient.totalCashReceived}). Yang
 * mengurangkan adalah pemanggil, yang memang memegang keduanya.</p>
 *
 * @param totalSales                 Σ nilai invoice pada periode, tanpa yang {@code VOID};
 *                                   penjualan walk-in IKUT (K14).
 * @param invoiceCount               cacah invoice yang membentuk {@code totalSales} — dari
 *                                   query yang SAMA, supaya keduanya tidak pernah lahir
 *                                   dari dua pemindaian yang bisa menyimpang bila data
 *                                   berubah di antaranya.
 * @param outletVisited              cacah outlet UNIK yang dikunjungi
 *                                   ({@code kind = OUTLET_VISIT}, {@code service_type =
 *                                   NORMAL}, {@code status = COMPLETED}; V011 baris 37–41 +
 *                                   TECH_DEBT T-11). Walk-in tidak menunjuk outlet sehingga
 *                                   otomatis tidak tercacah. Angka ini DILARANG dilipat
 *                                   dari beberapa {@code SalesPerformanceSlice}: outlet yang
 *                                   dikunjungi di dua trip akan tercacah dua kali (K3).
 * @param focValue                   Σ nilai barang gratis yang diberikan pada periode —
 *                                   INFORMASI nilai, bukan pendapatan, dan karena itu tidak
 *                                   pernah dijumlahkan ke {@code totalSales}.
 * @param avgActivityDurationMinutes rata-rata {@code completed_at − check_in_at} dalam menit
 *                                   bulat, hanya dari kunjungan yang benar-benar selesai.
 *                                   <b>{@code null} bila tidak ada satu pun</b> — bukan 0:
 *                                   0 menit berarti kunjungan yang selesai seketika, dan itu
 *                                   keadaan yang berbeda dari "belum ada kunjungan yang bisa
 *                                   dirata-ratakan". Layar yang menampilkan 0 untuk keduanya
 *                                   melaporkan sales yang belum bekerja sebagai sales yang
 *                                   bekerja sangat cepat.
 */
public record SalesPerformanceSlice(
        long totalSales,
        int invoiceCount,
        int outletVisited,
        long focValue,
        Integer avgActivityDurationMinutes
) {

    /**
     * Grup yang belum punya satu pun dokumen pada periode itu — bukan galat, melainkan sales
     * yang belum jalan. Dipakai pemanggil untuk grup yang ABSEN dari hasil
     * {@link SalesPerformanceClient#aggregateByTripGroups}, sebab seluruh SALES_STAFF aktif
     * tetap menjadi baris tabel termasuk yang seluruh angkanya nol (K7).
     */
    public static SalesPerformanceSlice empty() {
        return new SalesPerformanceSlice(0L, 0, 0, 0L, null);
    }
}
