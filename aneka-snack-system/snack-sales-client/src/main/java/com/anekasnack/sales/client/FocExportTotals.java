package com.anekasnack.sales.client;

import java.util.List;

/**
 * Rekap Laporan FOC atas SELURUH hasil saringan (UC-O-26 §19).
 *
 * <p>Ketiga angkanya lahir dari SATU query yang sama — tiga query terpisah bisa menyimpang
 * bila data berubah di antaranya, dan yang menyimpang adalah rekap yang tercetak di berkas
 * yang sudah diserahkan.</p>
 *
 * <p>{@code canceledValue} dipisah, tidak dikurangkan dari {@code totalValue}: pembaca yang
 * hanya melihat angka bersih tak bisa membedakan bulan tanpa pembatalan dari bulan yang
 * pembatalannya persis sebesar tambahannya.</p>
 */
public record FocExportTotals(
        long transactionCount,
        long totalValue,
        long canceledCount,
        long canceledValue,
        List<FocReasonTotalRow> byReason
) {
    public static FocExportTotals empty() {
        return new FocExportTotals(0, 0, 0, 0, List.of());
    }
}
