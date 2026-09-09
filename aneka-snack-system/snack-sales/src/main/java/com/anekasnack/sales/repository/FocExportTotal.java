package com.anekasnack.sales.repository;

/**
 * Rekap FOC untuk ekspor Laporan FOC (constructor expression JPQL, UC-O-26 §19).
 *
 * <p>Pembatalan dibawa TERPISAH, tidak dikurangkan dari {@code totalValue}: pembaca yang
 * hanya melihat angka bersih tak bisa membedakan bulan tanpa pembatalan dari bulan yang
 * pembatalannya persis sebesar tambahannya.</p>
 *
 * <p>Record, bukan {@code Object[]} — lihat catatan di {@link InvoiceExportTotal}.</p>
 */
public record FocExportTotal(long transactionCount, long totalValue,
                             long canceledCount, long canceledValue) {
}
