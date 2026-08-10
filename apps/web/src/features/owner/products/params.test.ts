import { describe, expect, it } from "vitest";
import {
  EMPTY_PRODUCT_QUERY,
  buildPanelHref,
  buildProductsHref,
  isActiveParam,
  parseProductPanel,
  parseProductQuery,
} from "./params";

describe("parseProductQuery", () => {
  /**
   * Default status = SEMUA, bukan hanya aktif. Menyembunyikan produk nonaktif secara
   * diam-diam membuat owner mengira produknya hilang lalu mendaftarkannya ulang dengan
   * SKU baru — padahal SKU lama tidak bisa didaur ulang (§4.4).
   */
  it("URL kosong → default: pencarian kosong, status SEMUA, halaman 0", () => {
    expect(parseProductQuery({})).toEqual(EMPTY_PRODUCT_QUERY);
    expect(EMPTY_PRODUCT_QUERY.status).toBe("all");
  });

  it("?isActive=true menyaring ke produk aktif saja", () => {
    expect(parseProductQuery({ isActive: "true" }).status).toBe("active");
  });

  it("membaca seluruh filter dari URL", () => {
    expect(parseProductQuery({ search: "sanjai", categoryId: "cat-1", isActive: "false", page: "2" })).toEqual({
      search: "sanjai",
      categoryId: "cat-1",
      status: "inactive",
      page: 2,
    });
  });

  it("mengambil nilai pertama bila kunci muncul dua kali di URL", () => {
    expect(parseProductQuery({ search: ["sanjai", "karak"] }).search).toBe("sanjai");
  });

  it("memangkas spasi — '?search=%20' tidak dianggap pencarian", () => {
    expect(parseProductQuery({ search: "  " }).search).toBe("");
  });

  /**
   * Halaman negatif/omong kosong dijepit, bukan diteruskan: `page=-1` sampai ke backend
   * sebagai Pageable tak valid, dan `page=abc` menjadi NaN yang membuat seluruh daftar
   * kosong tanpa satu pun pesan.
   */
  it("halaman tak masuk akal dijepit ke 0", () => {
    expect(parseProductQuery({ page: "-1" }).page).toBe(0);
    expect(parseProductQuery({ page: "abc" }).page).toBe(0);
    expect(parseProductQuery({ page: "" }).page).toBe(0);
  });

  it("status tak dikenal jatuh ke 'all', bukan daftar kosong", () => {
    expect(parseProductQuery({ isActive: "mungkin" }).status).toBe("all");
  });
});

describe("isActiveParam", () => {
  it("'all' tidak mengirim filter — undefined, bukan null atau string kosong", () => {
    expect(isActiveParam("all")).toBeUndefined();
    expect(isActiveParam("active")).toBe(true);
    expect(isActiveParam("inactive")).toBe(false);
  });
});

describe("buildProductsHref", () => {
  it("query default tidak mengotori URL", () => {
    expect(buildProductsHref(EMPTY_PRODUCT_QUERY, {})).toBe("/owner/products");
  });

  it("mengubah filter MERESET halaman ke 0", () => {
    const current = { search: "sanjai", categoryId: "", status: "all" as const, page: 3 };
    expect(buildProductsHref(current, { categoryId: "cat-1" })).toBe(
      "/owner/products?search=sanjai&categoryId=cat-1",
    );
  });

  it("berpindah halaman TIDAK mereset dirinya sendiri, dan filter ikut terbawa", () => {
    const current = { search: "sanjai", categoryId: "cat-1", status: "active" as const, page: 0 };
    expect(buildProductsHref(current, { page: 2 })).toBe(
      "/owner/products?search=sanjai&categoryId=cat-1&isActive=true&page=2",
    );
  });

  it("status default 'all' tidak ditulis ke URL", () => {
    expect(buildProductsHref(EMPTY_PRODUCT_QUERY, { status: "all" })).toBe("/owner/products");
  });

  it("status nonaktif ditulis sebagai isActive=false", () => {
    expect(buildProductsHref(EMPTY_PRODUCT_QUERY, { status: "inactive" })).toBe(
      "/owner/products?isActive=false",
    );
  });

  it("hasilnya bisa dibaca balik oleh parser — URL yang dikirim ke staf sampai utuh", () => {
    const current = { search: "karak", categoryId: "cat-2", status: "inactive" as const, page: 4 };
    const href = buildProductsHref(current, { page: 4 });
    const sp = Object.fromEntries(new URL(href, "https://x").searchParams);
    expect(parseProductQuery(sp)).toEqual(current);
  });
});

describe("panel di URL", () => {
  it("tanpa parameter → panel tertutup", () => {
    expect(parseProductPanel({})).toEqual({ mode: "closed" });
  });

  it("?new=1 membuka panel tambah", () => {
    expect(parseProductPanel({ new: "1" })).toEqual({ mode: "new" });
  });

  it("?edit={id} membuka panel ubah", () => {
    expect(parseProductPanel({ edit: "p-9" })).toEqual({ mode: "edit", id: "p-9" });
  });

  /**
   * `edit` menang atas `new`: URL yang memuat keduanya hanya lahir dari tautan yang
   * dirakit tangan, dan membuka form kosong di atas produk yang hendak diubah adalah
   * kegagalan yang lebih mahal daripada mengabaikan `new`.
   */
  it("bila keduanya ada, ubah yang menang", () => {
    expect(parseProductPanel({ new: "1", edit: "p-9" })).toEqual({ mode: "edit", id: "p-9" });
  });

  it("membuka panel MEMPERTAHANKAN pencarian, filter, dan halaman", () => {
    const current = { search: "sanjai", categoryId: "cat-1", status: "active" as const, page: 2 };
    expect(buildPanelHref(current, { mode: "new" })).toBe(
      "/owner/products?search=sanjai&categoryId=cat-1&isActive=true&page=2&new=1",
    );
  });

  it("menutup panel mengembalikan URL daftar yang sama persis", () => {
    const current = { search: "sanjai", categoryId: "", status: "inactive" as const, page: 3 };
    expect(buildPanelHref(current, { mode: "closed" })).toBe(
      buildProductsHref(current, { page: 3 }),
    );
  });

  it("id di-encode — id yang mengandung karakter URL tidak merusak query", () => {
    expect(buildPanelHref(EMPTY_PRODUCT_QUERY, { mode: "edit", id: "a b&c" })).toBe(
      "/owner/products?edit=a%20b%26c",
    );
  });
});
