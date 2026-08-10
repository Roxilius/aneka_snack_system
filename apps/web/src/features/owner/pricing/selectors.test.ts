import { describe, expect, it } from "vitest";
import type { PriceCodeItem, Product } from "@anekasnack/types";
import { countChanges, initialDraft, toItemsPayload, toPriceRows } from "./selectors";

const product = (id: string, sku: string, basePrice: number): Product => ({
  id,
  sku,
  name: `Produk ${sku}`,
  categoryId: "c-1",
  basePrice,
  unit: "pcs",
  lowStockThreshold: 0,
  isActive: true,
});

const PRODUCTS: Product[] = [
  product("p-1", "KKL-100G", 10000),
  product("p-2", "KSB-100G", 12000),
  product("p-3", "RDK-100G", 25000),
];

const item = (productId: string, price: number): PriceCodeItem => ({
  priceCodeId: "pc-1",
  priceCodeCode: "A",
  priceCodeName: "Harga Grosir",
  productId,
  productSku: "X",
  productName: "X",
  price,
});

describe("initialDraft", () => {
  it("produk tanpa harga khusus mulai KOSONG, bukan berisi harga dasar", () => {
    const draft = initialDraft(PRODUCTS, [item("p-1", 12000)]);

    expect(draft["p-1"]).toBe("12.000");
    // Kalau ini pernah terisi harga dasar, menyimpan tanpa menyunting apa pun akan
    // membuat SETIAP produk punya harga khusus — dan kenaikan harga dasar berikutnya
    // diam-diam tidak berlaku di mana pun.
    expect(draft["p-2"]).toBe("");
    expect(draft["p-3"]).toBe("");
  });
});

describe("toPriceRows", () => {
  it("menampilkan SELURUH produk, termasuk yang memakai harga dasar", () => {
    const rows = toPriceRows(PRODUCTS, initialDraft(PRODUCTS, [item("p-1", 12000)]));
    expect(rows).toHaveLength(3);
  });

  it("selisih dihitung terhadap harga dasar; kosong = tanpa selisih", () => {
    const rows = toPriceRows(PRODUCTS, { "p-1": "12.000", "p-2": "12.000", "p-3": "" });

    expect(rows[0]).toMatchObject({ codePrice: 12000, delta: 2000 });
    // Sama dengan harga dasar → selisih 0, dan itu BUKAN hal yang sama dengan "kosong":
    // layar menulis "sama", bukan "pakai dasar".
    expect(rows[1]).toMatchObject({ codePrice: 12000, delta: 0 });
    expect(rows[2]).toMatchObject({ codePrice: null, delta: null });
  });

  it("selisih negatif dipertahankan — harga grosir memang di bawah harga dasar", () => {
    const rows = toPriceRows(PRODUCTS, { "p-1": "9.000" });
    expect(rows[0].delta).toBe(-1000);
  });
});

describe("toItemsPayload", () => {
  /**
   * Inti aturannya: isian kosong TIDAK ikut dikirim. Endpoint mengganti seluruh isi,
   * jadi produk yang absen kehilangan harga khususnya dan kembali ke harga dasar.
   */
  it("isian kosong dibuang, bukan dikirim sebagai 0", () => {
    const payload = toItemsPayload({ "p-1": "12.000", "p-2": "", "p-3": "   " });

    expect(payload).toEqual([{ productId: "p-1", price: 12000 }]);
  });

  it("harga 0 yang DIKETIK tetap terkirim — nol sah untuk barang promo", () => {
    expect(toItemsPayload({ "p-1": "0" })).toEqual([{ productId: "p-1", price: 0 }]);
  });

  it("topeng ribuan diurai kembali ke integer Rupiah", () => {
    expect(toItemsPayload({ "p-1": "1.250.000" })).toEqual([
      { productId: "p-1", price: 1250000 },
    ]);
  });
});

describe("countChanges", () => {
  const original = { "p-1": "12.000", "p-2": "", "p-3": "25.000" };

  it("tanpa suntingan = 0 perubahan", () => {
    expect(countChanges({ ...original }, original)).toBe(0);
  });

  /** Topeng ribuan menulis ulang isian; itu bukan perubahan harga. */
  it("format berbeda dengan nilai sama tidak dihitung berubah", () => {
    expect(countChanges({ ...original, "p-1": "12000" }, original)).toBe(0);
  });

  it("mengosongkan isian DIHITUNG sebagai perubahan", () => {
    // Justru perubahan paling berarti: harga khusus dibatalkan.
    expect(countChanges({ ...original, "p-3": "" }, original)).toBe(1);
  });

  it("mengisi yang tadinya kosong dihitung, dan perubahan majemuk dijumlahkan", () => {
    expect(countChanges({ "p-1": "13.000", "p-2": "9.000", "p-3": "25.000" }, original)).toBe(2);
  });
});
