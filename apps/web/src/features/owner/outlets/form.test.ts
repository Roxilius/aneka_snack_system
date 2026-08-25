import { describe, expect, it } from "vitest";
import type { Outlet } from "@anekasnack/types";
import {
  COORD_LIMITS,
  emptyOutletForm,
  mapsHref,
  outletToForm,
  parseCoordinate,
  toSubmitValues,
} from "./form";
import type { OutletFormValues } from "./types";

const base: OutletFormValues = {
  code: "OL-001",
  name: "Toko Sumber Rejeki",
  address: "Jl. Cut Nyak Dien No. 12",
  city: "Banda Aceh",
  provinceId: "p-aceh",
  priceCodeId: "",
  contactPerson: "Bu Aisyah",
  contactPhone: "+628333222111",
  // Kosong = "biarkan termin yang berlaku"; fixture ini menguji jalur lain, bukan termin.
  paymentTermDays: "",
  latitude: "5.5483",
  longitude: "95.3238",
};

describe("toSubmitValues", () => {
  it("memangkas spasi dan membesarkan kode", () => {
    const r = toSubmitValues({ ...base, code: " ol-001 ", name: "  Toko  " });
    expect(r.code).toBe("OL-001");
    expect(r.name).toBe("Toko");
  });

  /**
   * Kode kosong berarti "belum punya kode", dan harus dikirim sebagai field yang HILANG.
   * String kosong lolos `@Size` lalu tersimpan sebagai kode kosong yang bentrok dengan
   * outlet lain yang juga "kosong".
   */
  it("kode kosong tidak dikirim sama sekali", () => {
    expect("code" in toSubmitValues({ ...base, code: "   " })).toBe(false);
  });

  it("kontak kosong tidak dikirim sama sekali", () => {
    const r = toSubmitValues({ ...base, contactPerson: " ", contactPhone: "" });
    expect("contactPerson" in r).toBe(false);
    expect("contactPhone" in r).toBe(false);
  });

  it("koordinat kosong tidak dikirim — bukan dikirim sebagai 0", () => {
    const r = toSubmitValues({ ...base, latitude: "", longitude: "" });
    expect("latitude" in r).toBe(false);
    expect("longitude" in r).toBe(false);
  });

  it("koordinat terisi dikirim sebagai angka, bukan string", () => {
    const r = toSubmitValues(base);
    expect(r.latitude).toBe(5.5483);
    expect(r.longitude).toBe(95.3238);
  });

  it("field wajib selalu ikut meski isinya kosong — biar server yang menolak", () => {
    const r = toSubmitValues({ ...emptyOutletForm() });
    expect(r).toMatchObject({ name: "", address: "", city: "", provinceId: "" });
    // Price code kosong = "pakai harga dasar", dikirim sebagai field yang HILANG.
    expect("priceCodeId" in r).toBe(false);
  });
});

describe("parseCoordinate", () => {
  it("string kosong dan omong kosong → undefined", () => {
    expect(parseCoordinate("", COORD_LIMITS.latitude)).toBeUndefined();
    expect(parseCoordinate("  ", COORD_LIMITS.latitude)).toBeUndefined();
    expect(parseCoordinate("abc", COORD_LIMITS.latitude)).toBeUndefined();
  });

  it("nol adalah koordinat yang sah, bukan nilai kosong", () => {
    expect(parseCoordinate("0", COORD_LIMITS.latitude)).toBe(0);
  });

  /**
   * Tertukarnya lintang–bujur adalah kesalahan yang sangat mudah terjadi di Indonesia
   * (bujur kita >90), dan hasilnya adalah titik di benua yang salah — bukan sekadar
   * angka yang meleset.
   */
  it("di luar rentang ditolak, termasuk bujur yang salah taruh di lintang", () => {
    expect(parseCoordinate("100.35", COORD_LIMITS.latitude)).toBeUndefined();
    expect(parseCoordinate("-91", COORD_LIMITS.latitude)).toBeUndefined();
    expect(parseCoordinate("181", COORD_LIMITS.longitude)).toBeUndefined();
  });

  it("batas rentang masih diterima", () => {
    expect(parseCoordinate("90", COORD_LIMITS.latitude)).toBe(90);
    expect(parseCoordinate("-180", COORD_LIMITS.longitude)).toBe(-180);
  });
});

describe("outletToForm", () => {
  const minimal: Outlet = {
    id: "o-1",
    name: "Toko Maju Jaya",
    address: "Jl. Sudirman No. 5",
    city: "Medan",
    provinceId: "p-sumut",
    provinceName: "Sumatera Utara",
    status: "PENDING_APPROVAL",
  };

  /** Outlet buatan sales belum punya kode — layar & form tidak boleh rusak karenanya. */
  it("outlet tanpa kode menghasilkan isian kosong, bukan 'null'", () => {
    expect(outletToForm(minimal).code).toBe("");
  });

  it("kontak & koordinat null menjadi string kosong", () => {
    const form = outletToForm({ ...minimal, contactPerson: null, latitude: null });
    expect(form.contactPerson).toBe("");
    expect(form.latitude).toBe("");
  });

  it("koordinat nol tetap terbaca sebagai '0', bukan dianggap kosong", () => {
    expect(outletToForm({ ...minimal, latitude: 0, longitude: 0 }).latitude).toBe("0");
  });

  it("bolak-balik: outlet → form → payload mempertahankan nilai aslinya", () => {
    const outlet: Outlet = {
      id: "o-1",
      code: "OL-001",
      name: "Toko Sumber Rejeki",
      address: "Jl. Cut Nyak Dien No. 12",
      city: "Banda Aceh",
      provinceId: "p-aceh",
      provinceName: "Aceh",
      contactPerson: "Bu Aisyah",
      contactPhone: "+628333222111",
      latitude: 5.5483,
      longitude: 95.3238,
      status: "ACTIVE",
    };
    expect(toSubmitValues(outletToForm(outlet))).toEqual({
      code: "OL-001",
      name: "Toko Sumber Rejeki",
      address: "Jl. Cut Nyak Dien No. 12",
      city: "Banda Aceh",
      provinceId: "p-aceh",
      contactPerson: "Bu Aisyah",
      contactPhone: "+628333222111",
      latitude: 5.5483,
      longitude: 95.3238,
    });
  });
});

describe("mapsHref", () => {
  it("kedua koordinat ada → tautan Google Maps", () => {
    expect(mapsHref(5.5483, 95.3238)).toBe("https://www.google.com/maps?q=5.5483,95.3238");
  });

  it("satu koordinat saja tidak menunjuk tempat mana pun", () => {
    expect(mapsHref(5.5483, null)).toBeUndefined();
    expect(mapsHref(null, 95.3238)).toBeUndefined();
    expect(mapsHref(undefined, undefined)).toBeUndefined();
  });

  it("koordinat nol tetap menghasilkan tautan", () => {
    expect(mapsHref(0, 0)).toBe("https://www.google.com/maps?q=0,0");
  });
});

describe("price code (§4.6)", () => {
  const outlet: Outlet = {
    id: "o-1",
    name: "Toko Sumber Rejeki",
    address: "Jl. Cut Nyak Dien No. 12",
    city: "Banda Aceh",
    provinceId: "p-aceh",
    status: "ACTIVE",
  };

  /**
   * Outlet tanpa price code memakai harga dasar untuk SELURUH produk — keadaan sah,
   * dan outlet buatan sales memang lahir begitu.
   */
  it("outlet tanpa price code menghasilkan isian kosong, bukan 'null'", () => {
    expect(outletToForm(outlet).priceCodeId).toBe("");
    expect(outletToForm({ ...outlet, priceCodeId: null }).priceCodeId).toBe("");
  });

  it("price code terpilih ikut terbawa ke payload", () => {
    const form = outletToForm({ ...outlet, priceCodeId: "pc-1", priceCodeName: "Harga Grosir" });
    expect(form.priceCodeId).toBe("pc-1");
    expect(toSubmitValues(form).priceCodeId).toBe("pc-1");
  });

  /**
   * Mengosongkan isian BERARTI melepas price code. Payload-nya tetap tanpa field itu,
   * dan backend menafsirkannya sebagai "tanpa price code" — bukan "biarkan seperti
   * semula", yang akan membuat pelepasan mustahil dilakukan lewat layar.
   */
  it("mengosongkan isian menghilangkan field dari payload", () => {
    const form = outletToForm({ ...outlet, priceCodeId: "pc-1" });
    expect("priceCodeId" in toSubmitValues({ ...form, priceCodeId: "  " })).toBe(false);
  });
});
