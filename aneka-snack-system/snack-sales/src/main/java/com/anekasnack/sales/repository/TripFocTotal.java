package com.anekasnack.sales.repository;

import java.util.UUID;

/**
 * Σ nilai FOC satu trip pada sebuah periode (constructor expression JPQL) — komponen
 * {@code focValue} pada {@code SalesPerformanceClient.aggregateByTripGroups}.
 *
 * <p>Terpisah dari {@link FocReasonTotal} yang mengelompokkan menurut ALASAN untuk laporan
 * FOC (§10.A.2): di sini alasan tidak relevan, yang ditanyakan hanya "berapa nilai barang
 * gratis yang keluar dari perjalanan ini". Menurunkannya dari rekap per-alasan berarti
 * pemanggil menjumlahkan baris di Java — hal yang sama dengan menjumlahkan satu halaman
 * daftar dan menyebutnya total.</p>
 *
 * @param focValue Σ {@code total_value} — INFORMASI nilai barang, bukan pendapatan.
 */
public record TripFocTotal(UUID tripId, long focValue) {
}
