package com.anekasnack.sales.repository;

import java.util.UUID;

/**
 * Agregat invoice satu trip PADA SEBUAH PERIODE (constructor expression JPQL) — bahan
 * {@code SalesPerformanceClient.aggregateByTripGroups} dan {@code aggregateByTrips}.
 *
 * <p>Terpisah dari {@link TripInvoiceTotals} yang sengaja TANPA rentang: yang di sana
 * menggambarkan trip secara utuh (dasar setoran, §6.1), yang di sini sepotong periode.
 * Menyatukan keduanya berarti satu argumen waktu yang lupa diisi diam-diam mengubah
 * "penjualan bulan ini" menjadi "penjualan sepanjang trip".</p>
 *
 * <p>Nilai dan cacah lahir dari satu baris hasil yang sama: dua query terpisah untuk
 * pertanyaan yang sama memindai {@code sales.invoices} dua kali, dan bisa menyimpang bila
 * data berubah di antaranya.</p>
 *
 * @param totalSales   Σ nilai invoice pada periode, tanpa yang {@code VOID}.
 * @param invoiceCount cacah invoice yang membentuknya.
 */
public record TripPerformanceTotals(UUID tripId, long totalSales, long invoiceCount) {
}
