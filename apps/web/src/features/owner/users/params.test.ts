import { describe, expect, it } from "vitest";
import {
  EMPTY_USER_QUERY,
  buildUserPanelHref,
  buildUsersHref,
  parseUserQuery,
} from "./params";

describe("parseUserQuery", () => {
  it("URL kosong → filter kosong dan halaman 0", () => {
    expect(parseUserQuery({})).toEqual(EMPTY_USER_QUERY);
  });

  it("membaca pencarian, peran, dan halaman dari URL", () => {
    expect(parseUserQuery({ search: "uda", role: "SALES_STAFF", page: "2" })).toEqual({
      search: "uda",
      roleName: "SALES_STAFF",
      page: 2,
    });
  });

  /** Parameter perannya bernama `role` — sama dengan yang diterima `GET /users`. */
  it("peran dibaca dari kunci `role`, bukan `roleName`", () => {
    expect(parseUserQuery({ roleName: "OWNER" }).roleName).toBe("");
    expect(parseUserQuery({ role: "OWNER" }).roleName).toBe("OWNER");
  });

  it("halaman negatif / bukan angka jatuh ke 0", () => {
    expect(parseUserQuery({ page: "-3" }).page).toBe(0);
    expect(parseUserQuery({ page: "abc" }).page).toBe(0);
  });

  /** searchParams Next bisa berupa array bila kuncinya muncul dua kali di URL. */
  it("nilai berupa array mengambil yang pertama", () => {
    expect(parseUserQuery({ search: ["uda", "joni"] }).search).toBe("uda");
  });
});

describe("buildUsersHref", () => {
  it("query kosong tidak meninggalkan tanda tanya menggantung", () => {
    expect(buildUsersHref(EMPTY_USER_QUERY)).toBe("/owner/users");
  });

  it("menulis pencarian dan peran ke URL", () => {
    expect(buildUsersHref(EMPTY_USER_QUERY, { search: "uda", roleName: "SALES_STAFF" })).toBe(
      "/owner/users?search=uda&role=SALES_STAFF",
    );
  });

  /**
   * Berpindah peran saat sedang di halaman 2 hampir selalu menghasilkan daftar kosong,
   * yang terbaca sebagai "tidak ada pengguna" alih-alih "halaman 2 dari hasil baru".
   */
  it("mengubah filter me-reset halaman ke 0", () => {
    const current = { search: "", roleName: "OWNER", page: 3 };
    expect(buildUsersHref(current, { roleName: "SALES_STAFF" })).toBe(
      "/owner/users?role=SALES_STAFF",
    );
  });

  it("berpindah halaman TIDAK me-reset filter", () => {
    const current = { search: "uda", roleName: "SALES_STAFF", page: 0 };
    expect(buildUsersHref(current, { page: 2 })).toBe(
      "/owner/users?search=uda&role=SALES_STAFF&page=2",
    );
  });
});

describe("buildUserPanelHref", () => {
  /** Menutup panel tidak boleh menghapus konteks yang sedang dilihat. */
  it("panel membawa seluruh filter dan halaman yang sedang aktif", () => {
    const current = { search: "uda", roleName: "SALES_STAFF", page: 2 };
    expect(buildUserPanelHref(current, { mode: "edit", id: "u-1" })).toBe(
      "/owner/users?search=uda&role=SALES_STAFF&page=2&edit=u-1",
    );
  });

  it("panel tertutup mengembalikan URL daftar apa adanya", () => {
    const current = { search: "uda", roleName: "", page: 0 };
    expect(buildUserPanelHref(current, { mode: "closed" })).toBe("/owner/users?search=uda");
  });
});
