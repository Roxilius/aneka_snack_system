package com.anekasnack.reporting.model;

import java.time.LocalDate;

/**
 * Rekap seluruh sales, mendampingi daftarnya dalam amplop yang SAMA (API_CONTRACT §14.5).
 *
 * <p><b>Dihitung server atas SELURUH sales, dan layar DILARANG menjumlahkannya ulang dari
 * {@code content}</b> — pola yang sama dengan {@code ReceivableAgingSummary} (§13.1a).</p>
 *
 * <p><b>{@code outletVisited} BUKAN penjumlahan kolom per baris.</b> Ia satu perhitungan
 * distinct atas gabungan seluruh trip: outlet yang dilayani dua sales adalah SATU outlet
 * yang terlayani, dan menjumlahkan kolomnya melaporkannya dua kali. Ini persis alasan
 * angka distinct dihitung di modul sales, bukan dilipat dari hasil per-trip (K3).</p>
 *
 * <p><b>Sengaja TIDAK memuat {@code avgActivityDurationMinutes}.</b> Rata-rata dari
 * rata-rata bukan rata-rata: sales dengan satu kunjungan 90 menit dan sales dengan sepuluh
 * kunjungan 10 menit akan menghasilkan "50 menit" yang tidak menggambarkan satu pun
 * kunjungan yang pernah terjadi. Menghitungnya benar menuntut jumlah kunjungan per sales
 * ikut dikirim — data yang tidak diminta layar mana pun.</p>
 *
 * @param periodFrom hari kalender WIB pertama yang termasuk — rentang yang BENAR-BENAR
 *                   dipakai server. Layar memajangnya apa adanya alih-alih menerjemahkan
 *                   ulang {@code ?period=} dengan jam browsernya sendiri.
 * @param periodTo   hari kalender WIB terakhir yang termasuk (inklusif).
 */
public record SalesPerformanceSummaryResponse(
        int salesCount,
        LocalDate periodFrom,
        LocalDate periodTo,
        long totalSales,
        long invoiceCount,
        long outletVisited,
        long focValue,
        long expenseTotal,
        long marginTrip,
        long outstandingReceivable
) {
}
