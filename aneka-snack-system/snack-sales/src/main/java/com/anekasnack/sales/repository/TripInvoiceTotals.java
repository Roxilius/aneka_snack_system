package com.anekasnack.sales.repository;

import java.util.UUID;

/**
 * Agregat invoice satu trip (constructor expression JPQL) — sisi penjualan &amp; piutang
 * dari {@code TripSalesTotals}.
 *
 * <p>Dua angka digabung dalam satu baris hasil karena keduanya berasal dari tabel yang
 * sama: memisahkannya berarti dua kali memindai {@code sales.invoices} untuk pertanyaan
 * yang sama.</p>
 *
 * @param totalSales  Σ nilai invoice, tanpa yang {@code VOID}.
 * @param outstanding Σ sisa belum dibayar dari invoice {@code UNPAID}/{@code PARTIAL}.
 */
public record TripInvoiceTotals(UUID tripId, long totalSales, long outstanding) {
}
