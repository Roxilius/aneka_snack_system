package com.anekasnack.sales.client;

/**
 * Rekap Laporan Aging Piutang atas SELURUH hasil saringan (UC-O-26 §19).
 *
 * <p>Dihitung DATABASE dengan penyaring yang IDENTIK dengan daftarnya — lihat catatan di
 * {@link SalesExportTotals}. Σ keempat ember di sini juga selalu sama dengan
 * {@code totalOutstanding}, invarian yang sama seperti per barisnya.</p>
 */
public record AgingExportTotals(
        int outletCount,
        long totalOutstanding,
        long days0To30,
        long days31To60,
        long days61To90,
        long over90
) {
    public static AgingExportTotals empty() {
        return new AgingExportTotals(0, 0, 0, 0, 0, 0);
    }
}
