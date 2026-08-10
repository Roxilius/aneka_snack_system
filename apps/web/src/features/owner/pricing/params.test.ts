import { describe, expect, it } from "vitest";
import {
  EMPTY_PRICE_CODE_QUERY,
  buildPricingHref,
  buildPricingPanelHref,
  parsePriceCodeQuery,
  parsePricingPanel,
  priceCodeDetailHref,
} from "./params";

describe("parsePriceCodeQuery", () => {
  it("URL kosong = daftar penuh halaman pertama", () => {
    expect(parsePriceCodeQuery({})).toEqual(EMPTY_PRICE_CODE_QUERY);
  });

  it("param ganda diambil yang pertama, bukan digabung jadi 'a,b'", () => {
    expect(parsePriceCodeQuery({ search: ["grosir", "eceran"] }).search).toBe("grosir");
  });

  /** Halaman negatif / bukan angka jatuh ke 0 — URL salah ketik tak boleh jadi daftar kosong. */
  it("page tak masuk akal jatuh ke 0", () => {
    expect(parsePriceCodeQuery({ page: "-3" }).page).toBe(0);
    expect(parsePriceCodeQuery({ page: "entah" }).page).toBe(0);
    expect(parsePriceCodeQuery({ page: "2" }).page).toBe(2);
  });
});

describe("buildPricingHref", () => {
  it("query kosong tidak menyisakan tanda tanya menggantung", () => {
    expect(buildPricingHref(EMPTY_PRICE_CODE_QUERY)).toBe("/owner/pricing");
  });

  /**
   * Mengetik pencarian baru saat di halaman 2 hampir selalu menghasilkan daftar kosong,
   * yang terbaca sebagai "tidak ada price code" alih-alih "halaman 2 hasil baru tak ada".
   */
  it("mengubah pencarian me-reset halaman", () => {
    expect(buildPricingHref({ search: "a", page: 2 }, { search: "grosir" })).toBe(
      "/owner/pricing?search=grosir",
    );
  });

  it("berpindah halaman mempertahankan pencarian", () => {
    expect(buildPricingHref({ search: "grosir", page: 0 }, { page: 1 })).toBe(
      "/owner/pricing?search=grosir&page=1",
    );
  });
});

describe("priceCodeDetailHref", () => {
  it("baris menautkan ke halaman detail — di sini detail memang punya isi sendiri", () => {
    expect(priceCodeDetailHref("pc-1")).toBe("/owner/pricing/pc-1");
  });
});

describe("panel", () => {
  it("edit menang atas new saat keduanya muncul di URL", () => {
    expect(parsePricingPanel({ new: "1", edit: "pc-1" })).toEqual({ mode: "edit", id: "pc-1" });
  });

  it("membuka panel tidak menghapus filter yang sedang aktif", () => {
    expect(buildPricingPanelHref({ search: "grosir", page: 1 }, { mode: "new" })).toBe(
      "/owner/pricing?search=grosir&page=1&new=1",
    );
  });

  it("menutup panel mengembalikan URL daftar apa adanya", () => {
    expect(buildPricingPanelHref({ search: "grosir", page: 1 }, { mode: "closed" })).toBe(
      "/owner/pricing?search=grosir&page=1",
    );
  });
});
