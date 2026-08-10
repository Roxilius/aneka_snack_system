import { describe, expect, it } from "vitest";
import {
  EMPTY_CATEGORY_QUERY,
  buildCategoriesHref,
  buildCategoryPanelHref,
  parseCategoryQuery,
} from "./params";

describe("parseCategoryQuery", () => {
  it("URL kosong → halaman 0", () => {
    expect(parseCategoryQuery({})).toEqual(EMPTY_CATEGORY_QUERY);
  });

  it("membaca halaman dari URL", () => {
    expect(parseCategoryQuery({ page: "3" }).page).toBe(3);
  });

  it("halaman tak masuk akal dijepit ke 0", () => {
    expect(parseCategoryQuery({ page: "-1" }).page).toBe(0);
    expect(parseCategoryQuery({ page: "abc" }).page).toBe(0);
  });
});

describe("buildCategoriesHref", () => {
  it("halaman pertama tidak mengotori URL", () => {
    expect(buildCategoriesHref(EMPTY_CATEGORY_QUERY)).toBe("/owner/categories");
  });

  it("halaman berikutnya ditulis ke URL", () => {
    expect(buildCategoriesHref(EMPTY_CATEGORY_QUERY, { page: 2 })).toBe("/owner/categories?page=2");
  });
});

describe("buildCategoryPanelHref", () => {
  it("membuka panel mempertahankan halaman yang sedang dilihat", () => {
    expect(buildCategoryPanelHref({ page: 2 }, { mode: "edit", id: "c-1" })).toBe(
      "/owner/categories?page=2&edit=c-1",
    );
  });

  it("menutup panel mengembalikan URL daftar", () => {
    expect(buildCategoryPanelHref({ page: 2 }, { mode: "closed" })).toBe(
      "/owner/categories?page=2",
    );
  });
});
