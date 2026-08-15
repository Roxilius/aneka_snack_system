/**
 * Hitung setoran yang seharusnya pada penutupan trip (API_CONTRACT §6.1 close):
 *   seharusnya_setor = Σ tunai penjualan − Σ expense.
 * Owner mencocokkan angka ini dengan `cashDeposited` fisik.
 *
 * Komponen refund DICABUT 14 Agu 2026 bersama seluruh fiturnya (V011 §3.9): retur
 * diselesaikan lewat swap barang, yang tak menyentuh uang. Ia dulu dipertahankan sebagai
 * parameter bernilai 0 — dan itulah yang membuatnya berbahaya, sebab rumus setoran
 * memajang pengurang yang tak pernah bisa terisi seolah suatu saat akan terisi.
 */
import type { Rupiah } from "@anekasnack/types";
import type { TripDepositSummary } from "@anekasnack/types";

export interface TripDepositInput {
  /** Total tunai yang terkumpul dari penjualan (receipt cashAmount + walk-in cash). */
  totalCashSales: Rupiah;
  /** Total expense trip (semua kategori). */
  totalExpense: Rupiah;
}

export function computeExpectedDeposit(input: TripDepositInput): TripDepositSummary {
  const totalCashSales = Math.round(input.totalCashSales);
  const totalExpense = Math.round(input.totalExpense);
  return {
    totalCashSales,
    totalExpense,
    expectedDeposit: totalCashSales - totalExpense,
  };
}

/** Selisih setoran fisik vs seharusnya (positif = lebih; negatif = kurang). */
export function depositVariance(expected: Rupiah, cashDeposited: Rupiah): Rupiah {
  return Math.round(cashDeposited) - Math.round(expected);
}
