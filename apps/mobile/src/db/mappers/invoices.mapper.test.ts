import { describe, expect, it } from "vitest";
import type { Invoice } from "@anekasnack/types";
import type { InvoiceRow } from "../schema/invoices";
import { invoiceToDomain, invoiceToRow, invoicesToDomain } from "./invoices.mapper";

function makeRow(over: Partial<InvoiceRow> = {}): InvoiceRow {
  return {
    id: "I1",
    docNo: "INV/2026/07/0001",
    tripId: "T1",
    outletId: "O1",
    outletName: "Toko Sederhana",
    totalAmount: 240_000,
    paidAmount: 100_000,
    outstandingAmount: 140_000,
    status: "PARTIAL",
    issuedAt: "2026-07-20T03:00:00Z",
    createdTz: "Asia/Makassar",
    dueDate: "2026-08-20",
    items: JSON.stringify([{ productId: "P1", qty: 20, unitPrice: 12_000 }]),
    synced: true,
    ...over,
  };
}

describe("invoiceToDomain", () => {
  it("memetakan seluruh field domain termasuk items", () => {
    expect(invoiceToDomain(makeRow())).toEqual({
      id: "I1",
      docNo: "INV/2026/07/0001",
      tripId: "T1",
      outletId: "O1",
      outletName: "Toko Sederhana",
      totalAmount: 240_000,
      paidAmount: 100_000,
      outstandingAmount: 140_000,
      status: "PARTIAL",
      issuedAt: "2026-07-20T03:00:00Z",
      createdTz: "Asia/Makassar",
      dueDate: "2026-08-20",
      items: [{ productId: "P1", qty: 20, unitPrice: 12_000 }],
    });
  });

  it("baris cache lama tanpa created_tz jatuh ke WIB", () => {
    // Invoice yang di-pull sebelum kolomnya ada tidak boleh membuat layar gagal —
    // perilakunya cukup sama dengan sebelum T-12.
    expect(invoiceToDomain(makeRow({ createdTz: null })).createdTz).toBe("Asia/Jakarta");
  });

  it("tidak membocorkan field device-local `synced` ke domain", () => {
    // Versi lama DAO menyebar `...row` sehingga `synced` ikut terbawa ke objek domain.
    expect(invoiceToDomain(makeRow({ synced: false }))).not.toHaveProperty("synced");
  });

  it("kolom null → field opsional undefined", () => {
    const domain = invoiceToDomain(
      makeRow({ outletId: null, outletName: null, issuedAt: null, dueDate: null }),
    );
    expect(domain.outletId).toBeUndefined();
    expect(domain.outletName).toBeUndefined();
    expect(domain.issuedAt).toBeUndefined();
    expect(domain.dueDate).toBeUndefined();
  });

  it("items null → array kosong (bukan undefined) agar layar tak perlu guard", () => {
    expect(invoiceToDomain(makeRow({ items: null })).items).toEqual([]);
  });

  it("items JSON rusak tidak melempar", () => {
    expect(invoiceToDomain(makeRow({ items: "[[[" })).items).toEqual([]);
  });

  /**
   * Baris yang di-pull SEBELUM `trip_id` ada tetap terbaca. Kolomnya nullable hanya
   * demi baris lama itu — di backend `invoices.trip_id` NOT NULL — dan membiarkan
   * `undefined` bocor ke tipe domain akan memaksa setiap pemanggil menangani dua
   * bentuk untuk keadaan yang bersifat sementara.
   */
  it("baris cache lama tanpa tripId tidak menggagalkan pembacaan", () => {
    expect(invoiceToDomain(makeRow({ tripId: null })).tripId).toBe("");
  });

  it("memetakan daftar dengan urutan terjaga", () => {
    expect(invoicesToDomain([makeRow({ id: "A" }), makeRow({ id: "B" })]).map((i) => i.id)).toEqual([
      "A",
      "B",
    ]);
  });
});

describe("invoiceToRow", () => {
  it("agregat yang absen tidak dihitung ulang di klien", () => {
    // Uang selalu dari BE: tanpa paidAmount, outstanding = total penuh — bukan hasil kalkulasi.
    const invoice: Invoice = {
      id: "I1",
      docNo: "INV/2026/07/0002",
      tripId: "T1",
      totalAmount: 50_000,
      status: "UNPAID",
      createdTz: "Asia/Jakarta",
    };
    const row = invoiceToRow(invoice);
    expect(row.paidAmount).toBe(0);
    expect(row.outstandingAmount).toBe(50_000);
  });

  it("items kosong disimpan sebagai null, bukan string '[]'", () => {
    expect(
      invoiceToRow({
        id: "I1",
        docNo: "X",
        tripId: "T1",
        totalAmount: 1,
        status: "UNPAID",
        createdTz: "Asia/Jakarta",
      }).items,
    ).toBeNull();
  });

  it("row → domain → row mempertahankan seluruh field domain", () => {
    const row = makeRow();
    expect(invoiceToRow(invoiceToDomain(row))).toEqual(row);
  });
});
