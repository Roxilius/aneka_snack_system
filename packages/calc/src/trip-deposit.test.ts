import { describe, expect, it } from "vitest";
import { computeExpectedDeposit, depositVariance } from "./trip-deposit";

describe("computeExpectedDeposit (§6.1)", () => {
  it("setoran = tunai penjualan − expense", () => {
    const s = computeExpectedDeposit({
      totalCashSales: 14000000,
      totalExpense: 1500000,
    });
    expect(s.expectedDeposit).toBe(12500000);
  });

  /**
   * Biaya melampaui tunai yang terkumpul → setoran NEGATIF, dan itu memang jawabannya:
   * trip yang membelanjakan lebih banyak daripada yang ditagihnya berutang pada kas,
   * bukan menyetor nol. Menjepitnya ke 0 akan menyembunyikan selisih yang justru
   * dicari owner saat menutup trip.
   */
  it("expense melampaui tunai → setoran negatif, tidak dijepit ke nol", () => {
    const s = computeExpectedDeposit({
      totalCashSales: 500000,
      totalExpense: 740000,
    });
    expect(s.expectedDeposit).toBe(-240000);
  });

  /** Rupiah = integer. Pecahan dibulatkan SEBELUM dikurangkan, bukan sesudah. */
  it("membulatkan tiap komponen sebelum mengurangkan", () => {
    const s = computeExpectedDeposit({
      totalCashSales: 100000.4,
      totalExpense: 25000.6,
    });
    expect(s.totalCashSales).toBe(100000);
    expect(s.totalExpense).toBe(25001);
    expect(s.expectedDeposit).toBe(74999);
  });
});

describe("depositVariance", () => {
  it("cocok → 0", () => {
    expect(depositVariance(12500000, 12500000)).toBe(0);
  });
  it("kurang → negatif", () => {
    expect(depositVariance(12500000, 12000000)).toBe(-500000);
  });
});
