import { describe, expect, it } from "vitest";
import type { ReceivableRow } from "../schema/receivables";
import {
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
      oldestDueDate: "2026-08-01",
      status: "PARTIAL",
    });
  });

  it("tidak menghitung ulang outstandingAmount di klien", () => {
    // Angka agregat SELALU dari BE — mapper hanya menyalin, meski tampak tak konsisten
    // dengan `outstandingInvoiceCount`.
    const domain = receivableToDomain(makeRow({ outstandingAmount: 999 }));
    expect(domain.outstandingAmount).toBe(999);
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

