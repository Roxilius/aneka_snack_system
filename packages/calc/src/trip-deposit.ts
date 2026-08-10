/**
 * Hitung setoran yang seharusnya pada penutupan trip (API_CONTRACT §6.1 close):
 *   seharusnya_setor = Σ tunai penjualan − Σ expense − Σ refund CASH.
 * Owner mencocokkan angka ini dengan `cashDeposited` fisik.
 */
import type { Rupiah } from "@anekasnack/types";
import type { TripDepositSummary } from "@anekasnack/types";

export interface TripDepositInput {
  /** Total tunai yang terkumpul dari penjualan (receipt cashAmount + walk-in cash). */
  totalCashSales: Rupiah;
  /** Total expense trip (semua kategori). */
  totalExpense: Rupiah;
  /** Total refund bermetode CASH yang sudah efektif. */
  totalCashRefund: Rupiah;
}

export function computeExpectedDeposit(input: TripDepositInput): TripDepositSummary {
  const totalCashSales = Math.round(input.totalCashSales);
  const totalExpense = Math.round(input.totalExpense);
  const totalCashRefund = Math.round(input.totalCashRefund);
  return {
    totalCashSales,
    totalExpense,
    totalCashRefund,
    expectedDeposit: totalCashSales - totalExpense - totalCashRefund,
  };
}

/** Selisih setoran fisik vs seharusnya (positif = lebih; negatif = kurang). */
export function depositVariance(expected: Rupiah, cashDeposited: Rupiah): Rupiah {
  return Math.round(cashDeposited) - Math.round(expected);
}
