import { describe, expect, it } from "vitest";
import {
  exceedingProducts,
  labelPrefixFor,
  nextPackageLabel,
  packingTotals,
  toSubmitItems,
  validatePackingDraft,
} from "./packing";
import type { PackingDraftRow } from "./types";

const row = (patch: Partial<PackingDraftRow> = {}): PackingDraftRow => ({
  rowId: "r1",
  packageLabel: "K-01",
  packageType: "KARDUS",
  productId: "p1",
  productName: "Keripik Sanjai",
  qty: "100",
  weightKg: "12.5",
  ...patch,
});

describe("packingTotals", () => {
  /**
   * DUA baris untuk produk yang SAMA — bentuk paling lazim di gudang, dan yang harus
   * menghasilkan SATU movement agregat 178 pcs di backend. Barisnya sendiri TIDAK
   * digabung di layar: menggabungkannya menghapus label kardus yang justru jadi alasan
   * packing list ada.
   */
  it("menjumlahkan qty per produk lintas baris tanpa menggabungkan barisnya", () => {
    const totals = packingTotals([
      row(),
      row({ rowId: "r2", packageLabel: "K-02", qty: "78", weightKg: "9.75" }),
    ]);
    expect(totals.rowCount).toBe(2);
    expect(totals.totalQty).toBe(178);
    expect(totals.qtyByProduct.p1).toBe(178);
  });

  /**
   * Isian qty kini BERTOPENG titik-ribuan (`NumericInput mode="integer"`), dan
   * `Number.parseInt("1.250", 10)` menghasilkan **1** — 1.250 pcs terkirim sebagai 1 pcs
   * tanpa satu pun pesan kesalahan. Test ini yang menahan parser-nya kembali ke `parseInt`.
   */
  it("qty bertopeng ribuan dibaca utuh, bukan terpotong di titik pertama", () => {
    const totals = packingTotals([row({ qty: "1.250" })]);
    expect(totals.totalQty).toBe(1250);
    expect(totals.qtyByProduct.p1).toBe(1250);
  });

  /** Koma dari topeng desimal harus setara titik — keduanya lahir dari isian yang sama. */
  it("berat berkoma setara berat bertitik", () => {
    expect(packingTotals([row({ weightKg: "12,5" })]).totalWeightKg).toBe(12.5);
  });

  it("total berat dibulatkan dua desimal", () => {
    expect(packingTotals([row(), row({ rowId: "r2", weightKg: "9.75" })]).totalWeightKg).toBe(22.25);
  });

  /** Berat murni catatan logistik — tanpanya packing list tetap sah. */
  it("tak satu pun baris berbobot → totalWeightKg null, bukan 0", () => {
    expect(packingTotals([row({ weightKg: "" })]).totalWeightKg).toBeNull();
  });

  it("koma diterima sebagai pemisah desimal — papan ketik Indonesia", () => {
    expect(packingTotals([row({ weightKg: "12,5" })]).totalWeightKg).toBe(12.5);
  });

  it("qty kosong / bukan angka dihitung nol, bukan NaN", () => {
    expect(packingTotals([row({ qty: "" }), row({ rowId: "r2", qty: "abc" })]).totalQty).toBe(0);
  });
});

describe("validatePackingDraft", () => {
  it("draf kosong ditolak dengan pesan pada form, bukan pada baris", () => {
    expect(validatePackingDraft([])).toEqual({
      form: "Tambahkan minimal satu baris kemasan sebelum menyimpan.",
    });
  });

  it("baris tanpa produk ditolak", () => {
    expect(validatePackingDraft([row({ productId: "" })]).r1).toContain("Produk wajib");
  });

  it("qty nol / negatif / pecahan ditolak", () => {
    expect(validatePackingDraft([row({ qty: "0" })]).r1).toContain("lebih dari nol");
    expect(validatePackingDraft([row({ qty: "-5" })]).r1).toContain("lebih dari nol");
  });

  it("berat yang bukan angka ditolak, berat kosong diterima", () => {
    expect(validatePackingDraft([row({ weightKg: "berat" })]).r1).toContain("angka");
    expect(validatePackingDraft([row({ weightKg: "" })])).toEqual({});
  });

  /**
   * Kuncinya `rowId`, bukan indeks: menghapus baris di tengah tidak boleh memindahkan
   * pesan kesalahannya ke baris di bawahnya.
   */
  it("pesan menempel pada rowId, bukan posisi", () => {
    const errors = validatePackingDraft([row({ rowId: "a" }), row({ rowId: "b", qty: "0" })]);
    expect(Object.keys(errors)).toEqual(["b"]);
  });
});

describe("exceedingProducts", () => {
  /**
   * Kasus yang paling mudah luput mata: dua kardus @100 untuk produk berstok 150 —
   * masing-masing terlihat aman, totalnya tidak. Ini persis yang ditolak backend.
   */
  it("membandingkan TOTAL lintas baris, bukan per baris", () => {
    const totals = packingTotals([row({ qty: "100" }), row({ rowId: "r2", qty: "100" })]);
    expect(exceedingProducts(totals, { p1: 150 })).toEqual([
      { productId: "p1", requested: 200, available: 150 },
    ]);
  });

  it("produk yang tak punya saldo dianggap nol, bukan tak terbatas", () => {
    const totals = packingTotals([row({ productId: "pX", qty: "5" })]);
    expect(exceedingProducts(totals, {})).toEqual([
      { productId: "pX", requested: 5, available: 0 },
    ]);
  });

  it("tepat sejumlah stok TIDAK dianggap berlebih", () => {
    expect(exceedingProducts(packingTotals([row({ qty: "100" })]), { p1: 100 })).toEqual([]);
  });
});

describe("toSubmitItems", () => {
  it("kondisi selalu GOOD — hanya barang layak yang boleh naik van", () => {
    expect(toSubmitItems([row()])[0]!.condition).toBe("GOOD");
  });

  /** Kosong dikirim sebagai field yang HILANG, bukan string/angka kosong. */
  it("label & berat kosong tidak ikut dikirim", () => {
    const item = toSubmitItems([row({ packageLabel: "  ", weightKg: "" })])[0]!;
    expect(item).not.toHaveProperty("packageLabel");
    expect(item).not.toHaveProperty("weightKg");
  });

  it("dua baris produk sama tetap dua item — agregasi urusan backend", () => {
    const items = toSubmitItems([row(), row({ rowId: "r2", qty: "78" })]);
    expect(items).toHaveLength(2);
    expect(items[0]!.productId).toBe(items[1]!.productId);
  });
});

describe("nextPackageLabel", () => {
  it("melanjutkan penomoran tertinggi, bukan menghitung jumlah baris", () => {
    // Baris K-02 dihapus lalu ditambah lagi: nomor berikutnya 04, bukan 03 yang bentrok.
    const rows = [row({ packageLabel: "K-01" }), row({ rowId: "r3", packageLabel: "K-03" })];
    expect(nextPackageLabel(rows, "K")).toBe("K-04");
  });

  it("mengabaikan label berawalan lain — kardus & plastik dinomori terpisah", () => {
    expect(nextPackageLabel([row({ packageLabel: "P-07" })], "K")).toBe("K-01");
  });

  it("label yang diketik bebas tidak menggagalkan penomoran", () => {
    expect(nextPackageLabel([row({ packageLabel: "kardus besar" })], "K")).toBe("K-01");
  });

  it("awalan mengikuti jenis kemasan", () => {
    expect(labelPrefixFor("KARDUS")).toBe("K");
    expect(labelPrefixFor("PLASTIK")).toBe("P");
    expect(labelPrefixFor("LOOSE")).toBe("L");
  });
});
