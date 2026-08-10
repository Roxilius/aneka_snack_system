package com.anekasnack.sales.model;

/**
 * Ringkasan penjualan satu outlet dalam N hari terakhir (API_CONTRACT §8) — sumber KPI
 * "Penjualan 30 hari" di halaman detail outlet.
 *
 * <p>Ada sebagai endpoint tersendiri, bukan dijumlahkan dari daftar invoice di layar:
 * daftar itu hanya memuat satu halaman, jadi totalnya akan berhenti di beberapa baris
 * teratas sementara angkanya dipajang seolah total sebenarnya (conventions.md §1).</p>
 *
 * <p>{@code days} ikut dikembalikan supaya layar menuliskan periode yang BENAR-BENAR
 * dihitung server, bukan periode yang diasumsikannya sendiri.</p>
 */
public record SalesSummaryResponse(
        long totalAmount,
        long invoiceCount,
        int days
) {
}
