import { describe, expect, it } from "vitest";
import type { Outlet } from "@anekasnack/types";
import type { OutletPriceRow, OutletRow } from "../schema/outlets";
import {
  outletPriceToDomain,
  outletPriceToRow,
  outletToDomain,
  outletToRow,
  outletsToDomain,
} from "./outlets.mapper";

function makeRow(over: Partial<OutletRow> = {}): OutletRow {
  return {
    id: "O1",
    code: "OUT-001",
    name: "Toko Sederhana",
    address: "Jl. Merdeka 1",
    city: "Padang",
    provinceId: "PROV-13",
    provinceName: "Sumatera Barat",
    contactPerson: "Budi",
    contactPhone: "08123",
    latitude: -0.95,
    longitude: 100.35,
    status: "ACTIVE",
    synced: true,
    ...over,
  };
}

describe("outletToDomain", () => {
  it("memetakan seluruh field domain", () => {
    expect(outletToDomain(makeRow())).toEqual({
      id: "O1",
      code: "OUT-001",
      name: "Toko Sederhana",
      address: "Jl. Merdeka 1",
      city: "Padang",
      provinceId: "PROV-13",
    provinceName: "Sumatera Barat",
      contactPerson: "Budi",
      contactPhone: "08123",
      latitude: -0.95,
      longitude: 100.35,
      status: "ACTIVE",
    });
  });

  it("tidak membocorkan field device-local `synced` ke domain", () => {
    expect(outletToDomain(makeRow({ synced: false }))).not.toHaveProperty("synced");
  });

  it("mengubah kolom null jadi field opsional undefined", () => {
    const domain = outletToDomain(
      makeRow({ contactPerson: null, contactPhone: null, latitude: null, longitude: null }),
    );
    expect(domain.contactPerson).toBeUndefined();
    expect(domain.contactPhone).toBeUndefined();
    expect(domain.latitude).toBeUndefined();
    expect(domain.longitude).toBeUndefined();
  });

  /**
   * `provinceName` didenormalisasi dari master provinsi backend dan boleh absen —
   * yang WAJIB ada hanya `provinceId`, karena itulah yang menautkan ke masternya.
   */
  it("provinceName null → undefined, provinceId tetap terbawa", () => {
    const domain = outletToDomain(makeRow({ provinceName: null }));
    expect(domain.provinceName).toBeUndefined();
    expect(domain.provinceId).toBe("PROV-13");
  });

  it("memetakan daftar dengan urutan terjaga", () => {
    expect(outletsToDomain([makeRow({ id: "A" }), makeRow({ id: "B" })]).map((o) => o.id)).toEqual([
      "A",
      "B",
    ]);
  });
});

describe("outletToRow", () => {
  it("mengubah field opsional yang kosong jadi kolom null", () => {
    const outlet: Outlet = {
      id: "O1",
      code: "OUT-001",
      name: "Toko Sederhana",
      address: "Jl. Merdeka 1",
      city: "Padang",
      provinceId: "PROV-13",
    provinceName: "Sumatera Barat",
      status: "ACTIVE",
    };
    const row = outletToRow(outlet);
    expect(row.contactPerson).toBeNull();
    expect(row.latitude).toBeNull();
  });

  it("menandai baris hasil sync sebagai synced", () => {
    expect(outletToRow(outletToDomain(makeRow({ synced: false }))).synced).toBe(true);
  });

  it("row → domain → row mempertahankan seluruh field domain", () => {
    const row = makeRow();
    expect(outletToRow(outletToDomain(row))).toEqual(row);
  });
});

describe("harga per-outlet", () => {
  const priceRow: OutletPriceRow = {
    outletId: "O1",
    productId: "P1",
    price: 13_500,
    effectiveFrom: "2026-07-01",
  };

  it("memetakan row ⇄ domain tanpa kehilangan field", () => {
    expect(outletPriceToRow(outletPriceToDomain(priceRow))).toEqual(priceRow);
  });

  it("effectiveFrom null → undefined di domain, kembali null di row", () => {
    const domain = outletPriceToDomain({ ...priceRow, effectiveFrom: null });
    expect(domain.effectiveFrom).toBeUndefined();
    expect(outletPriceToRow(domain).effectiveFrom).toBeNull();
  });
});
