package com.anekasnack.sales.repository;

/**
 * Hasil query agregat penjualan (constructor expression JPQL).
 *
 * <p>Ada supaya total dan jumlah invoice datang dalam SATU query, bukan dua — dan
 * supaya keduanya dihitung DB, bukan dijumlahkan dari halaman invoice di layar
 * (conventions.md §1).</p>
 */
public record SalesTotal(long totalAmount, long invoiceCount) {
}
