import { describe, expect, it } from "vitest";
import type { Product } from "@anekasnack/types";
import type { ProductRow } from "../schema/catalog";
import { productToDomain, productToRow, productsToDomain } from "./catalog.mapper";

function makeRow(over: Partial<ProductRow> = {}): ProductRow {
  return {
    id: "P1",
    sku: "SKU-1",
    name: "Karak Kaliang",
    categoryId: "C1",
    categoryName: "Kering",
    basePrice: 12_000,
    unit: "pcs",
    lowStockThreshold: 10,
    isActive: true,
    synced: true,
    ...over,
  };
}

describe("productToDomain", () => {
  it("memetakan seluruh field domain", () => {
    expect(productToDomain(makeRow())).toEqual({
      id: "P1",
      sku: "SKU-1",
      name: "Karak Kaliang",
      categoryId: "C1",
      categoryName: "Kering",
      basePrice: 12_000,
      unit: "pcs",
      lowStockThreshold: 10,
      isActive: true,
    });
  });

  it("tidak membocorkan field device-local `synced` ke domain", () => {
    expect(productToDomain(makeRow({ synced: false }))).not.toHaveProperty("synced");
  });

  it("mengubah kolom null jadi field opsional undefined", () => {
    expect(productToDomain(makeRow({ categoryName: null })).categoryName).toBeUndefined();
  });

  it("memetakan daftar dengan urutan terjaga", () => {
    const rows = [makeRow({ id: "A" }), makeRow({ id: "B" })];
    expect(productsToDomain(rows).map((p) => p.id)).toEqual(["A", "B"]);
  });
});

describe("productToRow", () => {
  it("mengubah field opsional yang kosong jadi kolom null", () => {
    const product: Product = {
      id: "P1",
      sku: "SKU-1",
      name: "Karak Kaliang",
      categoryId: "C1",
      basePrice: 12_000,
      unit: "pcs",
      lowStockThreshold: 10,
      isActive: true,
    };
    expect(productToRow(product).categoryName).toBeNull();
  });

  it("menandai baris hasil sync sebagai synced", () => {
    expect(productToRow(productToDomain(makeRow({ synced: false }))).synced).toBe(true);
  });
});

describe("round-trip", () => {
  it("row → domain → row mempertahankan seluruh field domain", () => {
    const row = makeRow();
    expect(productToRow(productToDomain(row))).toEqual(row);
  });
});
