import { describe, expect, it } from "vitest";
import { effectiveTotalWeight, emptyCargoForm, rowsFromTopup, toSubmitValues, validateCargoForm } from "./form";
import type { CargoDraftRow, CargoFormValues } from "./types";

const row = (patch: Partial<CargoDraftRow> = {}): CargoDraftRow => ({
  rowId: "r1",
  packageLabel: "C-01",
  packageType: "KARDUS",
  productId: "p1",
  productName: "Keripik Sanjai",
  qty: "60",
  weightKg: "21.25",
  ...patch,
});

const form = (patch: Partial<CargoFormValues> = {}): CargoFormValues => ({
  ...emptyCargoForm(),
  tripId: "t1",
  sourceLocationId: "gudang",
  expedition: "Sentral Cargo",
  destinationCity: "Banda Aceh",
  items: [row()],
  ...patch,
});

describe("effectiveTotalWeight", () => {
  /**
   * Ekspedisi menimbang paket UTUH, jadi angka hasil timbangan menang atas penjumlahan
   * per kemasan. Menjumlahkan diam-diam akan mengganti angka resmi dengan taksiran.
   */
  it("berat yang DIKETIK menang atas penjumlahan baris", () => {
    expect(effectiveTotalWeight(form({ totalWeightKg: "42.5" }))).toBe(42.5);
  });

  it("kolom kosong → dijumlahkan dari baris, dibulatkan dua desimal", () => {
    const values = form({ items: [row(), row({ rowId: "r2", weightKg: "9.75" })] });
    expect(effectiveTotalWeight(values)).toBe(31);
  });

  /** Berat murni catatan logistik — kiriman tanpa berat sama sekali tetap sah. */
  it("tak ada berat di mana pun → null, bukan 0", () => {
    expect(effectiveTotalWeight(form({ items: [row({ weightKg: "" })] }))).toBeNull();
  });

  it("koma diterima sebagai pemisah desimal", () => {
    expect(effectiveTotalWeight(form({ totalWeightKg: "42,5" }))).toBe(42.5);
  });
});

describe("validateCargoForm", () => {
  it("form lengkap tanpa kesalahan", () => {
    expect(validateCargoForm(form())).toEqual({});
  });

  it("trip, gudang, ekspedisi, dan kota tujuan wajib", () => {
    const errors = validateCargoForm(
      form({ tripId: "", sourceLocationId: "", expedition: " ", destinationCity: "" }),
    );
    expect(Object.keys(errors).sort()).toEqual([
      "destinationCity",
      "expedition",
      "sourceLocationId",
      "tripId",
    ]);
  });

  it("packing list kosong ditolak", () => {
    expect(validateCargoForm(form({ items: [] })).items).toContain("tidak boleh kosong");
  });

  /** Kuncinya `rowId`, bukan indeks — menghapus baris tak memindahkan pesannya. */
  it("kesalahan baris menempel pada rowId", () => {
    const errors = validateCargoForm(
      form({ items: [row({ rowId: "a" }), row({ rowId: "b", qty: "0" })] }),
    );
    expect(errors.b).toContain("lebih dari nol");
    expect(errors.a).toBeUndefined();
  });

  it("berat total yang bukan angka ditolak", () => {
    expect(validateCargoForm(form({ totalWeightKg: "berat" })).totalWeightKg).toBeDefined();
  });
});

describe("toSubmitValues", () => {
  /** Kosong dikirim sebagai field yang HILANG, bukan string kosong. */
  it("field opsional kosong tidak ikut dikirim", () => {
    const payload = toSubmitValues(form(), "Asia/Jakarta");
    expect(payload).not.toHaveProperty("topupRequestId");
    expect(payload).not.toHaveProperty("trackingNo");
    expect(payload).not.toHaveProperty("destinationLoket");
    expect(payload).not.toHaveProperty("notes");
  });

  /**
   * `topupRequestId` yang terisi itulah yang membuat status permintaan bergerak SENDIRI
   * di backend — tidak ada aksi "Penuhi" tersendiri (UC-W-13 Alt-A).
   */
  it("topupRequestId ikut saat panel dibuka dari kotak masuk", () => {
    const payload = toSubmitValues(form({ topupRequestId: "tr1" }), "Asia/Jakarta");
    expect(payload.topupRequestId).toBe("tr1");
  });

  it("berat total diturunkan dari baris bila tak diketik", () => {
    expect(toSubmitValues(form(), "Asia/Jakarta").totalWeightKg).toBe(21.25);
  });

  it("createdTz dikirim apa adanya dari perangkat", () => {
    expect(toSubmitValues(form(), "Asia/Makassar").createdTz).toBe("Asia/Makassar");
  });
});

describe("rowsFromTopup", () => {
  /**
   * Baris hasil turunan tetap BISA disunting: `qty` permintaan adalah yang DIMINTA
   * sales, sedangkan yang dikirim bergantung stok gudang hari itu. Backend yang
   * memutuskan FULFILLED vs PARTIALLY_FULFILLED dengan membandingkan keduanya.
   */
  it("menurunkan satu baris per produk beserta namanya", () => {
    const rows = rowsFromTopup([
      { productId: "p1", productName: "Sanjai", qty: 120 },
      { productId: "p2", productName: "Rendang", qty: 40 },
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ packageLabel: "C-01", productId: "p1", qty: "120" });
    expect(rows[1]!.packageLabel).toBe("C-02");
  });

  it("nama produk yang absen jadi string kosong, bukan 'null'", () => {
    expect(rowsFromTopup([{ productId: "p1", qty: 5 }])[0]!.productName).toBe("");
  });
});
