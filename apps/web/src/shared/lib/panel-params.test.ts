import { describe, expect, it } from "vitest";
import { parsePanel, withPanel } from "./panel-params";

describe("parsePanel", () => {
  it("tanpa parameter → tertutup", () => {
    expect(parsePanel({})).toEqual({ mode: "closed" });
  });

  it("?new=1 membuka panel tambah", () => {
    expect(parsePanel({ new: "1" })).toEqual({ mode: "new" });
  });

  it("?edit={id} membuka panel ubah", () => {
    expect(parsePanel({ edit: "c-9" })).toEqual({ mode: "edit", id: "c-9" });
  });

  /**
   * `edit` menang atas `new`. URL yang memuat keduanya hanya lahir dari tautan yang
   * dirakit tangan, dan membuka form KOSONG di atas baris yang hendak diubah adalah
   * kegagalan yang lebih mahal daripada mengabaikan `new`.
   */
  it("bila keduanya ada, ubah yang menang", () => {
    expect(parsePanel({ new: "1", edit: "c-9" })).toEqual({ mode: "edit", id: "c-9" });
  });

  it("nilai ganda di URL → ambil yang pertama", () => {
    expect(parsePanel({ edit: ["a", "b"] })).toEqual({ mode: "edit", id: "a" });
  });

  it("?new selain 1 tidak membuka apa pun", () => {
    expect(parsePanel({ new: "true" })).toEqual({ mode: "closed" });
  });
});

describe("withPanel", () => {
  it("menutup panel mengembalikan href daftar apa adanya", () => {
    expect(withPanel("/owner/products?search=sanjai", { mode: "closed" })).toBe(
      "/owner/products?search=sanjai",
    );
  });

  it("menyambung dengan ? bila href belum punya query", () => {
    expect(withPanel("/owner/categories", { mode: "new" })).toBe("/owner/categories?new=1");
  });

  it("menyambung dengan & bila href sudah punya query", () => {
    expect(withPanel("/owner/products?page=2", { mode: "new" })).toBe(
      "/owner/products?page=2&new=1",
    );
  });

  /**
   * Konteks yang sedang dilihat WAJIB bertahan saat panel dibuka — pencarian, filter,
   * dan halaman. Owner biasanya mengoreksi beberapa baris berturut-turut; kehilangan
   * daftar di belakangnya setiap kali panel dibuka membuat pekerjaan itu mustahil.
   */
  it("filter dan halaman ikut terbawa", () => {
    expect(withPanel("/owner/products?search=karak&isActive=true&page=3", { mode: "edit", id: "p-1" }))
      .toBe("/owner/products?search=karak&isActive=true&page=3&edit=p-1");
  });

  it("id di-encode — id ber-karakter URL tidak merusak query", () => {
    expect(withPanel("/owner/categories", { mode: "edit", id: "a b&c" })).toBe(
      "/owner/categories?edit=a%20b%26c",
    );
  });

  it("bolak-balik: hasilnya bisa dibaca ulang parsePanel", () => {
    const href = withPanel("/owner/categories?page=2", { mode: "edit", id: "c-7" });
    const sp = Object.fromEntries(new URL(href, "https://x").searchParams);
    expect(parsePanel(sp)).toEqual({ mode: "edit", id: "c-7" });
  });
});
