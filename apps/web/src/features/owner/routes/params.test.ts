import { describe, expect, it } from "vitest";
import {
  EMPTY_ROUTE_QUERY,
  buildRoutesHref,
  buildRoutesPanelHref,
  parseRouteQuery,
  parseRoutesPanel,
  routeDetailHref,
} from "./params";

describe("parseRouteQuery", () => {
  it("URL kosong = daftar penuh halaman pertama", () => {
    expect(parseRouteQuery({})).toEqual(EMPTY_ROUTE_QUERY);
  });

  it("param ganda diambil yang pertama, bukan digabung jadi 'a,b'", () => {
    expect(parseRouteQuery({ search: ["aceh", "sumbar"] }).search).toBe("aceh");
  });

  /** Halaman negatif / bukan angka jatuh ke 0 — URL salah ketik tak boleh jadi daftar kosong. */
  it("page tak masuk akal jatuh ke 0", () => {
    expect(parseRouteQuery({ page: "-3" }).page).toBe(0);
    expect(parseRouteQuery({ page: "entah" }).page).toBe(0);
    expect(parseRouteQuery({ page: "2" }).page).toBe(2);
  });
});

describe("buildRoutesHref", () => {
  it("query kosong tidak menyisakan tanda tanya menggantung", () => {
    expect(buildRoutesHref(EMPTY_ROUTE_QUERY)).toBe("/owner/routes");
  });

  /**
   * Mengetik pencarian baru saat di halaman 2 hampir selalu menghasilkan daftar kosong,
   * yang terbaca sebagai "tidak ada rute" alih-alih "halaman 2 hasil baru tak ada".
   */
  it("mengubah pencarian me-reset halaman", () => {
    expect(buildRoutesHref({ search: "a", page: 2 }, { search: "aceh" })).toBe(
      "/owner/routes?search=aceh",
    );
  });

  it("berpindah halaman mempertahankan pencarian", () => {
    expect(buildRoutesHref({ search: "aceh", page: 0 }, { page: 1 })).toBe(
      "/owner/routes?search=aceh&page=1",
    );
  });
});

describe("keadaan panel", () => {
  it("menutup panel mempertahankan filter DAN halaman", () => {
    expect(buildRoutesPanelHref({ search: "aceh", page: 2 }, { mode: "closed" })).toBe(
      "/owner/routes?search=aceh&page=2",
    );
  });

  it("membuka panel ubah membawa id barisnya", () => {
    expect(buildRoutesPanelHref(EMPTY_ROUTE_QUERY, { mode: "edit", id: "r1" })).toBe(
      "/owner/routes?edit=r1",
    );
  });

  it("panel dibaca kembali dari URL yang sama", () => {
    expect(parseRoutesPanel({ edit: "r1" })).toEqual({ mode: "edit", id: "r1" });
    expect(parseRoutesPanel({ new: "1" })).toEqual({ mode: "new" });
    expect(parseRoutesPanel({})).toEqual({ mode: "closed" });
  });
});

describe("routeDetailHref", () => {
  it("baris menuju halaman detail, bukan panel", () => {
    expect(routeDetailHref("r1")).toBe("/owner/routes/r1");
  });
});
