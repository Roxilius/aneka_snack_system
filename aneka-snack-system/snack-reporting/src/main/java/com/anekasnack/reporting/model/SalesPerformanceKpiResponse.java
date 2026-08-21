package com.anekasnack.reporting.model;

/**
 * Kartu KPI satu sales pada halaman drill-down (API_CONTRACT §14.5).
 *
 * <p>Isinya SAMA dengan kolom-kolom {@link SalesPerformanceResponse} minus identitasnya:
 * angka yang dibaca di baris tabel dan angka yang dibaca setelah barisnya diklik harus
 * berasal dari aturan yang sama, kalau tidak drill-down akan membantah daftarnya sendiri.
 * Yang berbeda hanya kemasannya — di sini bersarang di {@code kpi} karena halaman detail
 * juga membawa daftar trip dan dokumen.</p>
 *
 * <p>{@code marginTrip} boleh negatif; {@code avgActivityDurationMinutes} boleh null;
 * {@code outstandingReceivable} adalah SALDO tanpa batas periode — alasan ketiganya ada di
 * javadoc {@link SalesPerformanceResponse}.</p>
 */
public record SalesPerformanceKpiResponse(
        long tripCount,
        long totalSales,
        int invoiceCount,
        int outletVisited,
        long focValue,
        long expenseTotal,
        long marginTrip,
        Integer avgActivityDurationMinutes,
        long outstandingReceivable
) {
}
