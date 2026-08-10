import { describe, expect, it } from "vitest";
import type { Route } from "@anekasnack/types";
import {
  append,
  countChanges,
  draftOutletIds,
  initialDraft,
  moveDown,
  moveUp,
  removeAt,
  routeSummary,
  toOutletsPayload,
} from "./selectors";
import type { RouteDraftItem } from "./types";

const OUTLET_A = "40000000-0000-4000-8000-000000000001";
const OUTLET_B = "40000000-0000-4000-8000-000000000002";
const OUTLET_C = "40000000-0000-4000-8000-000000000003";

const route: Route = {
  id: "50000000-0000-4000-8000-000000000001",
  name: "Rute Aceh",
  description: null,
  outletCount: 3,
  tripCount: 1,
  outlets: [
    // Sengaja TIDAK terurut: `initialDraft` yang bertanggung jawab mengurutkannya.
    { outletId: OUTLET_C, outletName: "Kedai Uni Ros", sequenceOrder: 3 },
    { outletId: OUTLET_A, outletName: "Toko Sumber Rejeki", sequenceOrder: 1 },
    { outletId: OUTLET_B, outletName: "Toko Maju Jaya", sequenceOrder: 2 },
  ],
};

const draft = (...ids: string[]): RouteDraftItem[] =>
  ids.map((outletId) => ({ outletId, outletName: `Outlet ${outletId.slice(-1)}` }));

describe("initialDraft", () => {
  it("mengurutkan susunan sesuai sequenceOrder, bukan urutan kiriman", () => {
    expect(draftOutletIds(initialDraft(route))).toEqual([OUTLET_A, OUTLET_B, OUTLET_C]);
  });

  /** Outlet terhapus: yang hilang cuma namanya — barisnya TIDAK boleh ikut hilang. */
  it("mempertahankan baris yang outletName-nya null", () => {
    const tanpaNama: Route = {
      ...route,
      outlets: [{ outletId: OUTLET_A, outletName: null, sequenceOrder: 1 }],
    };
    expect(initialDraft(tanpaNama)).toEqual([{ outletId: OUTLET_A, outletName: null }]);
  });

  it("rute kosong menghasilkan draf kosong, bukan gagal", () => {
    expect(initialDraft({ ...route, outletCount: 0, outlets: [] })).toEqual([]);
  });
});

describe("memindahkan baris", () => {
  it("moveUp menukar dengan tetangga di atas", () => {
    expect(draftOutletIds(moveUp(draft(OUTLET_A, OUTLET_B, OUTLET_C), 1)))
      .toEqual([OUTLET_B, OUTLET_A, OUTLET_C]);
  });

  it("moveDown menukar dengan tetangga di bawah", () => {
    expect(draftOutletIds(moveDown(draft(OUTLET_A, OUTLET_B, OUTLET_C), 1)))
      .toEqual([OUTLET_A, OUTLET_C, OUTLET_B]);
  });

  /**
   * Di ujung = TANPA EFEK, bukan melingkar. Baris yang melompat ke ujung lain terbaca
   * sebagai hilang, dan rute melingkar bukan hal yang pernah diminta.
   */
  it("di ujung tidak melingkar", () => {
    const awal = draft(OUTLET_A, OUTLET_B);
    expect(draftOutletIds(moveUp(awal, 0))).toEqual([OUTLET_A, OUTLET_B]);
    expect(draftOutletIds(moveDown(awal, 1))).toEqual([OUTLET_A, OUTLET_B]);
  });

  it("indeks di luar jangkauan tidak merusak susunan", () => {
    const awal = draft(OUTLET_A, OUTLET_B);
    expect(draftOutletIds(moveUp(awal, 9))).toEqual([OUTLET_A, OUTLET_B]);
    expect(draftOutletIds(moveDown(awal, -1))).toEqual([OUTLET_A, OUTLET_B]);
    expect(draftOutletIds(removeAt(awal, 5))).toEqual([OUTLET_A, OUTLET_B]);
  });

  it("tidak mengubah array masukan (draf disimpan di state React)", () => {
    const awal = draft(OUTLET_A, OUTLET_B);
    moveUp(awal, 1);
    moveDown(awal, 0);
    removeAt(awal, 0);
    expect(draftOutletIds(awal)).toEqual([OUTLET_A, OUTLET_B]);
  });
});

describe("append", () => {
  it("menambahkan outlet di akhir susunan", () => {
    const hasil = append(draft(OUTLET_A), { value: OUTLET_B, label: "Toko Maju Jaya" });
    expect(hasil.at(-1)).toEqual({ outletId: OUTLET_B, outletName: "Toko Maju Jaya" });
  });

  /** UNIQUE (route_id, outlet_id) di V005 akan menolaknya — jangan tunggu sampai Simpan. */
  it("mengabaikan outlet yang sudah ada di rute", () => {
    const hasil = append(draft(OUTLET_A, OUTLET_B), { value: OUTLET_A, label: "Duplikat" });
    expect(draftOutletIds(hasil)).toEqual([OUTLET_A, OUTLET_B]);
  });
});

describe("toOutletsPayload", () => {
  /**
   * Inti aturannya: urutan DIHITUNG ULANG 1..n dari posisi tampilan. Angka bolong
   * (1,2,4) membuat kartu "Masuk rute" di detail outlet berbunyi "ke-4 dari 3".
   */
  it("menomori ulang 1..n dari urutan tampilan", () => {
    expect(toOutletsPayload(draft(OUTLET_C, OUTLET_A, OUTLET_B))).toEqual([
      { outletId: OUTLET_C, sequenceOrder: 1 },
      { outletId: OUTLET_A, sequenceOrder: 2 },
      { outletId: OUTLET_B, sequenceOrder: 3 },
    ]);
  });

  it("tidak meninggalkan urutan bolong setelah baris tengah dikeluarkan", () => {
    const sisa = removeAt(draft(OUTLET_A, OUTLET_B, OUTLET_C), 1);
    expect(toOutletsPayload(sisa).map((o) => o.sequenceOrder)).toEqual([1, 2]);
  });

  /** Draf kosong = "keluarkan seluruh outlet" — payload sah, bukan kiriman terlarang. */
  it("draf kosong menghasilkan daftar kosong", () => {
    expect(toOutletsPayload([])).toEqual([]);
  });
});

describe("countChanges", () => {
  const tersimpan = draft(OUTLET_A, OUTLET_B, OUTLET_C);

  it("nol saat draf sama persis dengan yang tersimpan", () => {
    expect(countChanges(draft(OUTLET_A, OUTLET_B, OUTLET_C), tersimpan)).toBe(0);
  });

  /** Isi rutenya sama, tapi KAPAN toko disinggahi berubah — itu perubahan yang berarti. */
  it("menghitung perpindahan posisi meski isinya sama", () => {
    expect(countChanges(draft(OUTLET_B, OUTLET_A, OUTLET_C), tersimpan)).toBe(2);
  });

  it("menghitung outlet yang dikeluarkan", () => {
    // OUTLET_B keluar (1) dan OUTLET_C naik satu posisi (1).
    expect(countChanges(draft(OUTLET_A, OUTLET_C), tersimpan)).toBe(2);
  });

  it("menghitung outlet yang baru masuk", () => {
    expect(countChanges(draft(OUTLET_A, OUTLET_B, OUTLET_C, "x"), tersimpan)).toBe(1);
  });

  it("mengosongkan seluruh rute dihitung sebanyak barisnya", () => {
    expect(countChanges([], tersimpan)).toBe(3);
  });
});

describe("routeSummary", () => {
  it("memakai agregat backend, bukan panjang daftar outlet", () => {
    // outlets sengaja hanya berisi satu baris: yang dipajang tetap angka agregat.
    expect(routeSummary({ ...route, outletCount: 9, tripCount: 2 }))
      .toBe("9 outlet · 2 trip berjalan");
  });

  /** Nol ditulis sebagai kalimat: "0 trip" memaksa pembaca menafsirkannya sendiri. */
  it("nol ditulis sebagai kalimat, bukan angka", () => {
    expect(routeSummary({ ...route, outletCount: 0, tripCount: 0 }))
      .toBe("belum ada outlet · belum dipakai trip");
  });
});
