import { describe, expect, it } from "vitest";
import type { PriceCodeItem, StockBalance, StockCondition } from "@anekasnack/types";
import {
  isBelowThreshold,
  isSellable,
  sortBalancesForDisplay,
  toPriceCodeViews,
} from "./selectors";

const balance = (condition: StockCondition, qty: number, locationId: string, locationName?: string): StockBalance => ({
  productId: "p-1",
  locationId,
  locationName,
  condition,
  qty,
});

describe("isSellable", () => {
  /**
   * Inti aturan bisnisnya (PRD §206). Kalau baris ini pernah berubah jadi hanya "GOOD",
   * stok OBBF yang masih ada di gudang akan terbaca nol dan memicu produksi ulang.
   */
  it("OBBF ikut layak jual — hanya SPOILED yang tidak", () => {
    expect(isSellable("GOOD")).toBe(true);
    expect(isSellable("OBBF")).toBe(true);
    expect(isSellable("SPOILED")).toBe(false);
  });
});

describe("sortBalancesForDisplay", () => {
  it("baris rusak selalu di bawah, layak jual diurut nama lokasi", () => {
    const sorted = sortBalancesForDisplay([
      balance("SPOILED", 3, "l1", "Gudang Utama"),
      balance("GOOD", 4, "l2", "Van Aceh"),
      balance("GOOD", 8, "l1", "Gudang Utama"),
    ]);
    expect(sorted.map((b) => `${b.locationName}/${b.condition}`)).toEqual([
      "Gudang Utama/GOOD",
      "Van Aceh/GOOD",
      "Gudang Utama/SPOILED",
    ]);
  });

  it("tidak mengubah array masukan", () => {
    const input = [balance("SPOILED", 1, "l1"), balance("GOOD", 2, "l2")];
    sortBalancesForDisplay(input);
    expect(input[0].condition).toBe("SPOILED");
  });
});

describe("toPriceCodeViews", () => {
  const item = (codeName: [string, string], price: number): PriceCodeItem => ({
    priceCodeId: `pc-${codeName[0]}`,
    priceCodeCode: codeName[0],
    priceCodeName: codeName[1],
    productId: "p-1",
    productSku: "KKL-200G",
    productName: "Karak Kaliang 200g",
    price,
  });

  const ITEMS: PriceCodeItem[] = [
    item(["B", "Harga Eceran"], 16000),
    item(["A", "Harga Grosir"], 13500),
  ];

  /**
   * Diurut KODE, bukan harga: owner mencari "berapa harga di A", dan urutan yang
   * berubah setiap kali satu harga disunting mustahil dibaca sekilas.
   */
  it("diurut berdasarkan kode price code", () => {
    expect(toPriceCodeViews(ITEMS, 15000).map((v) => v.code)).toEqual(["A", "B"]);
  });

  /** Harga grosir memang DI BAWAH harga dasar — selisih negatif harus dipertahankan. */
  it("selisih dihitung terhadap harga dasar, boleh negatif", () => {
    const views = toPriceCodeViews(ITEMS, 15000);
    expect(views[0]).toMatchObject({ code: "A", price: 13500, delta: -1500 });
    expect(views[1]).toMatchObject({ code: "B", price: 16000, delta: 1000 });
  });

  it("harga sama dengan dasar memberi selisih 0, bukan -0", () => {
    const views = toPriceCodeViews([item(["C", "Harga Promo"], 15000)], 15000);
    expect(Object.is(views[0].delta, 0)).toBe(true);
  });

  /**
   * Produk yang tidak terdaftar di price code mana pun memang memakai harga dasar di
   * SEMUA outlet — daftar kosong, bukan baris dengan harga nol.
   */
  it("produk tanpa harga khusus menghasilkan daftar kosong", () => {
    expect(toPriceCodeViews([], 15000)).toEqual([]);
  });
});

describe("isBelowThreshold", () => {
  it("di bawah ambang → true", () => {
    expect(isBelowThreshold(12, 30)).toBe(true);
  });

  it("tepat di ambang BUKAN peringatan", () => {
    expect(isBelowThreshold(30, 30)).toBe(false);
  });

  // Ambang 0 berarti produk sengaja tidak dipantau — bukan "selalu menipis".
  it("ambang 0 tidak pernah memicu peringatan", () => {
    expect(isBelowThreshold(0, 0)).toBe(false);
  });
});
