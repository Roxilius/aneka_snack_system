import { describe, expect, it } from "vitest";
import type { ExpenseListSummary, StockTitip, TripSummary } from "@anekasnack/types";
import {
  expenseBreakdown,
  remainingTitipQty,
  salesNotRecordedYet,
} from "./selectors";

const ringkasanNol: TripSummary = {
  totalSales: 0,
  totalCashCollected: 0,
  totalTransferCollected: 0,
  totalOutstandingReceivable: 0,
  totalExpense: 250_000,
  expectedDeposit: -250_000,
};

/**
 * `canCloseTrip` & `canLoadVan` diuji di `shared/lib/trip-params.test.ts` — layar gudang
 * memutuskan hal yang sama, jadi aturan dan pengujinya pindah bersama-sama.
 */

describe("salesNotRecordedYet", () => {
  /** Keadaan BAKU hari ini — sisi tulis modul penjualan belum ada (TECH_DEBT T-2). */
  it("keempat angka nol → layar wajib menjelaskan sebabnya", () => {
    expect(salesNotRecordedYet(ringkasanNol)).toBe(true);
  });

  /**
   * Memeriksa KEEMPAT angka, bukan hanya `totalSales`: begitu T-2 mendarat, trip yang
   * seluruh transaksinya piutang punya penjualan besar dengan kas nol — dan keterangan
   * "pencatatan belum tersedia" tidak boleh muncul lagi di sana.
   */
  it("piutang terisi sudah berarti penjualan tercatat, meski kas nol", () => {
    expect(
      salesNotRecordedYet({ ...ringkasanNol, totalOutstandingReceivable: 500_000 }),
    ).toBe(false);
  });

  it("biaya terisi TIDAK membatalkan keterangan — biaya memang sudah hidup", () => {
    expect(salesNotRecordedYet({ ...ringkasanNol, totalExpense: 1_000_000 })).toBe(true);
  });
});

describe("expenseBreakdown", () => {
  const summary: ExpenseListSummary = {
    totalAmount: 515_000,
    byCategory: { FUEL: 250_000, LODGING: 180_000, FOOD: 85_000 },
  };

  it("terurut dari terbesar, berlabel Indonesia, ber-persentase bulat", () => {
    const rows = expenseBreakdown(summary);
    expect(rows.map((r) => r.category)).toEqual(["FUEL", "LODGING", "FOOD"]);
    expect(rows[0]).toMatchObject({ label: "Bahan bakar", amount: 250_000, percentage: 49 });
  });

  /**
   * Kategori tanpa pengeluaran TIDAK dimunculkan sebagai baris nol: "belum ada biaya
   * penginapan" berbeda dari "penginapan Rp 0", dan tujuh baris yang enam di antaranya
   * nol justru menyembunyikan yang satu itu.
   */
  it("kategori yang tak ada di rekap tidak dimunculkan sebagai baris nol", () => {
    expect(expenseBreakdown(summary)).toHaveLength(3);
  });

  it("rekap kosong → tanpa baris, tanpa NaN", () => {
    expect(expenseBreakdown({ totalAmount: 0, byCategory: {} })).toEqual([]);
  });

  /** Pembagian dengan total nol tak boleh melahirkan NaN yang lolos ke layar. */
  it("total nol → persentase 0, bukan NaN", () => {
    const rows = expenseBreakdown({ totalAmount: 0, byCategory: { FUEL: 0, FOOD: 1 } });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.percentage).toBe(0);
  });
});

describe("remainingTitipQty", () => {
  const titip = (pickedQty: number | undefined): StockTitip => ({
    id: "t1",
    tripId: "trip1",
    sourceLocationId: "van",
    titipLocationId: "loket",
    titipedAt: "2026-08-13T04:30:00",
    status: "OPEN",
    createdTz: "Asia/Jakarta",
    items: [
      { productId: "p1", condition: "GOOD", qty: 100, pickedQty },
      { productId: "p2", condition: "GOOD", qty: 40, pickedQty: 40 },
    ],
  });

  it("sisa = Σ(qty − pickedQty) lintas seluruh baris", () => {
    expect(remainingTitipQty(titip(40))).toBe(60);
  });

  /** `pickedQty` absen berarti belum pernah diambil, bukan nol yang hilang. */
  it("pickedQty absen dihitung sebagai nol", () => {
    expect(remainingTitipQty(titip(undefined))).toBe(100);
  });
});
