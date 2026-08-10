import { describe, expect, it } from "vitest";
import type { CreditBalanceRow, ReceivableRow } from "../schema/receivables";
import {
  creditBalanceToDomain,
  creditBalanceToRow,
  receivableToDomain,
  receivableToRow,
  receivablesToDomain,
} from "./receivables.mapper";

function makeRow(over: Partial<ReceivableRow> = {}): ReceivableRow {
  return {
    outletId: "O1",
    outletName: "Toko Sederhana",
    outstandingInvoiceCount: 3,
    outstandingAmount: 450_000,
    creditBalance: 50_000,
    netReceivable: 400_000,
    oldestDueDate: "2026-08-01",
    status: "PARTIAL",
    ...over,
  };
}

describe("receivableToDomain", () => {
  it("memetakan seluruh field agregat apa adanya", () => {
    expect(receivableToDomain(makeRow())).toEqual({
      outletId: "O1",
      outletName: "Toko Sederhana",
      outstandingInvoiceCount: 3,
      outstandingAmount: 450_000,
      creditBalance: 50_000,
      netReceivable: 400_000,
      oldestDueDate: "2026-08-01",
      status: "PARTIAL",
    });
  });

  it("tidak menghitung ulang netReceivable di klien", () => {
    // Angka agregat SELALU dari BE — mapper hanya menyalin, meski tampak tak konsisten.
    const domain = receivableToDomain(makeRow({ netReceivable: 999 }));
    expect(domain.netReceivable).toBe(999);
  });

  it("outletName null → undefined, tapi oldestDueDate null TETAP null", () => {
    // `null` di oldestDueDate adalah informasi ("belum ada jatuh tempo"), bukan ketiadaan.
    const domain = receivableToDomain(makeRow({ outletName: null, oldestDueDate: null }));
    expect(domain.outletName).toBeUndefined();
    expect(domain.oldestDueDate).toBeNull();
  });

  it("memetakan daftar dengan urutan terjaga", () => {
    expect(
      receivablesToDomain([makeRow({ outletId: "A" }), makeRow({ outletId: "B" })]).map(
        (r) => r.outletId,
      ),
    ).toEqual(["A", "B"]);
  });

  it("row → domain → row mempertahankan seluruh field", () => {
    const row = makeRow();
    expect(receivableToRow(receivableToDomain(row))).toEqual(row);
  });
});

describe("creditBalance", () => {
  const row: CreditBalanceRow = {
    outletId: "O1",
    balance: 75_000,
    lastUpdatedAt: "2026-07-29T10:00:00Z",
  };

  it("memetakan row ⇄ domain tanpa kehilangan field", () => {
    expect(creditBalanceToRow(creditBalanceToDomain(row))).toEqual(row);
  });

  it("lastUpdatedAt null → undefined di domain, kembali null di row", () => {
    const domain = creditBalanceToDomain({ ...row, lastUpdatedAt: null });
    expect(domain.lastUpdatedAt).toBeUndefined();
    expect(creditBalanceToRow(domain).lastUpdatedAt).toBeNull();
  });
});
