package com.anekasnack.reporting.model;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Response GET /performance/sales/{userId} — drill-down satu sales (API_CONTRACT §14.5).
 *
 * <p><b>TANPA field foto di mana pun</b> (K11): penyimpanan bukti kunjungan belum ada
 * (TECH_DEBT T-13), dan mengirim field kosong sekarang berarti layar merender bingkai
 * gambar yang selamanya kosong — terbaca sebagai gagal muat, bukan sebagai fitur yang
 * belum ada. Halaman yang menyebutkannya lebih jujur daripada kolom yang diam.</p>
 *
 * <p>Ketiga daftar dokumen dipotong 20 baris terbaru MASING-MASING dan difilter oleh
 * stempel waktunya SENDIRI ({@code issuedAt}/{@code givenAt}/{@code spentAt}) di dalam
 * periode — bukan oleh tanggal trip induknya. Layar menyebutkan "20 terbaru" supaya daftar
 * yang terpotong tidak terbaca sebagai daftar penuh, aturan yang sama dengan
 * {@code lowStockCount} di §14.1.</p>
 *
 * @param periodFrom hari kalender WIB pertama yang termasuk — sama artinya dengan
 *                   {@link SalesPerformanceSummaryResponse#periodFrom()}. Ada di sini juga
 *                   karena halaman ini bisa dibuka langsung lewat URL, tanpa melewati
 *                   daftarnya.
 * @param periodTo   hari kalender WIB terakhir yang termasuk (inklusif).
 */
public record SalesPerformanceDetailResponse(
        UUID salesUserId,
        String salesName,
        LocalDate periodFrom,
        LocalDate periodTo,
        SalesPerformanceKpiResponse kpi,
        List<PerformanceTripResponse> trips,
        List<PerformanceInvoiceResponse> invoices,
        List<PerformanceFocResponse> focTransactions,
        List<PerformanceExpenseResponse> expenses
) {
}
