package com.anekasnack.trip.repository.projection;

import com.anekasnack.trip.entity.ExpenseCategory;

/**
 * Total biaya per kategori (constructor expression JPQL) — isi
 * {@code ExpenseListSummary.byCategory} (API_CONTRACT §12.2).
 *
 * <p>Ada supaya rekap kategori benar-benar dihitung DATABASE, bukan dijumlahkan dari
 * halaman yang sedang tampil (conventions.md §1). Daftar biaya dipaginasi: menjumlahkan
 * di layar berarti "total BBM" berubah setiap kali pengguna pindah halaman.</p>
 */
public record ExpenseCategoryTotal(ExpenseCategory category, long total) {
}
