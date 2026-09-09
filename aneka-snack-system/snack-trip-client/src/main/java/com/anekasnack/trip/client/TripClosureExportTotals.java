package com.anekasnack.trip.client;

/**
 * Rekap Laporan Trip Closure atas SELURUH hasil saringan (UC-O-26 §19).
 *
 * <p>Dihitung DATABASE, bukan dijumlahkan dari baris yang terambil: ekspor dibatasi
 * {@code maxRows}, jadi menjumlahkan barisnya melaporkan potongan pertama sebagai total —
 * dan angkanya cocok dengan yang tercetak, sehingga tak ada yang terlihat salah.</p>
 *
 * <p>Selisih setoran sengaja TIDAK dibawa, dengan alasan yang sama seperti pada
 * {@link TripClosureExportRow}: rumusnya milik {@code @anekasnack/calc}, satu tempat.</p>
 */
public record TripClosureExportTotals(
        long tripCount,
        long totalSales,
        long totalCashCollected,
        long totalTransferCollected,
        long totalOutstandingReceivable,
        long totalExpense,
        long totalCashDeposited
) {
    public static TripClosureExportTotals empty() {
        return new TripClosureExportTotals(0, 0, 0, 0, 0, 0, 0);
    }
}
