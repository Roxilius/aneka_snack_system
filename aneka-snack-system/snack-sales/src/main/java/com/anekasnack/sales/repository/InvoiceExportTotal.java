package com.anekasnack.sales.repository;

/**
 * Rekap invoice untuk ekspor Laporan Penjualan (constructor expression JPQL, UC-O-26 §19).
 *
 * <p>Record, bukan {@code Object[]}: hasil multi-select yang dibaca lewat indeks larik
 * berhenti dikompilasi-periksa sama sekali, dan menukar dua kolom {@code sum} yang
 * bertipe sama adalah kekeliruan yang tak menerbitkan galat apa pun — hanya laporan uang
 * yang salah. Pola yang sama sudah dipakai {@link SalesTotal} dan {@link FocReasonTotal}.</p>
 *
 * <p>{@code totalOutstanding} sengaja TIDAK dibawa sebagai kolom sendiri: ia selalu
 * {@code totalInvoiced - totalPaid}, dan kolom ketiga yang dihitung DB memberi peluang
 * ketiganya tak lagi konsisten bila salah satu {@code sum}-nya kelak disaring berbeda.</p>
 */
public record InvoiceExportTotal(long invoiceCount, long totalInvoiced, long totalPaid) {
}
