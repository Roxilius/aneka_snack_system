import { describe, expect, it } from "vitest";
import {
  EMPTY_OUTLET_QUERY,
  buildOutletPanelHref,
  buildOutletsHref,
  parseOutletQuery,
  statusParam,
} from "./params";

describe("parseOutletQuery", () => {
  it("URL kosong → seluruh filter kosong dan halaman 0", () => {
    expect(parseOutletQuery({})).toEqual(EMPTY_OUTLET_QUERY);
  });

  it("membaca pencarian, provinsi, status, dan halaman dari URL", () => {
    expect(
      parseOutletQuery({
        search: "sumber",
        provinceId: "p-1",
        status: "PENDING_APPROVAL",
        page: "2",
      }),
    ).toEqual({ search: "sumber", provinceId: "p-1", status: "pending", page: 2 });
  });

  /**
   * Status tak dikenal jatuh ke "all", bukan ke daftar kosong: URL salah ketik lebih
   * baik menampilkan semuanya daripada terbaca sebagai "outletnya hilang".
   */
  it("status tak dikenal jatuh ke all", () => {
    expect(parseOutletQuery({ status: "SEMBARANG" }).status).toBe("all");
  });

  it("halaman tak masuk akal dijepit ke 0", () => {
    expect(parseOutletQuery({ page: "-1" }).page).toBe(0);
    expect(parseOutletQuery({ page: "abc" }).page).toBe(0);
  });

  it("mengambil nilai pertama bila kunci muncul dua kali", () => {
    expect(parseOutletQuery({ search: ["sumber", "maju"] }).search).toBe("sumber");
  });
});

describe("statusParam", () => {
  it("memetakan tab layar ke status backend", () => {
    expect(statusParam("pending")).toBe("PENDING_APPROVAL");
    expect(statusParam("active")).toBe("ACTIVE");
    expect(statusParam("inactive")).toBe("INACTIVE");
  });

  it("all tidak mengirim filter sama sekali", () => {
    expect(statusParam("all")).toBeUndefined();
  });
});

describe("buildOutletsHref", () => {
  it("query kosong tidak mengotori URL", () => {
    expect(buildOutletsHref(EMPTY_OUTLET_QUERY)).toBe("/owner/outlets");
  });

  it("status default tidak ditulis ke URL", () => {
    expect(buildOutletsHref(EMPTY_OUTLET_QUERY, { status: "all" })).toBe("/owner/outlets");
  });

  it("banner antrean menyetel tab Menunggu", () => {
    expect(buildOutletsHref(EMPTY_OUTLET_QUERY, { status: "pending" })).toBe(
      "/owner/outlets?status=PENDING_APPROVAL",
    );
  });

  /**
   * Mengubah filter saat berada di halaman 3 hampir selalu menghasilkan daftar kosong,
   * yang terbaca sebagai "tidak ada outlet" alih-alih "halaman itu tidak ada lagi".
   */
  it("mengubah filter me-reset halaman ke 0", () => {
    expect(buildOutletsHref({ ...EMPTY_OUTLET_QUERY, page: 3 }, { search: "maju" })).toBe(
      "/owner/outlets?search=maju",
    );
  });

  it("berpindah halaman TIDAK menghapus filter yang sedang aktif", () => {
    expect(
      buildOutletsHref({ search: "maju", provinceId: "p-1", status: "active", page: 0 }, { page: 2 }),
    ).toBe("/owner/outlets?search=maju&provinceId=p-1&status=ACTIVE&page=2");
  });
});

describe("buildOutletPanelHref", () => {
  it("membuka panel mempertahankan filter dan halaman yang sedang dilihat", () => {
    expect(
      buildOutletPanelHref(
        { search: "maju", provinceId: "", status: "pending", page: 2 },
        { mode: "edit", id: "o-1" },
      ),
    ).toBe("/owner/outlets?search=maju&status=PENDING_APPROVAL&page=2&edit=o-1");
  });

  it("menutup panel mengembalikan URL daftar apa adanya", () => {
    expect(
      buildOutletPanelHref({ ...EMPTY_OUTLET_QUERY, page: 2 }, { mode: "closed" }),
    ).toBe("/owner/outlets?page=2");
  });

  it("panel tambah memakai penanda new", () => {
    expect(buildOutletPanelHref(EMPTY_OUTLET_QUERY, { mode: "new" })).toBe(
      "/owner/outlets?new=1",
    );
  });
});
