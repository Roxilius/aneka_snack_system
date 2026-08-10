import { describe, expect, it } from "vitest";
import { computeExpectedDeposit, depositVariance } from "./trip-deposit";

describe("computeExpectedDeposit (§6.1)", () => {
  it("setoran = tunai penjualan − expense − refund CASH", () => {
    const s = computeExpectedDeposit({
      totalCashSales: 14000000,
      totalExpense: 1500000,
      totalCashRefund: 0,
    });
    expect(s.expectedDeposit).toBe(12500000);
  });

  it("refund CASH mengurangi setoran", () => {
    const s = computeExpectedDeposit({
      totalCashSales: 5000000,
      totalExpense: 500000,
      totalCashRefund: 240000,
    });
    expect(s.expectedDeposit).toBe(4260000);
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
