import { describe, expect, it } from "vitest";
import type { Trip } from "@anekasnack/types";
import type { TripRow } from "../schema/trips";
import {
  activeTripToRow,
  tripToActive,
  tripToDomain,
  tripToRow,
  tripsToActive,
  tripsToDomain,
} from "./trips.mapper";

function makeRow(over: Partial<TripRow> = {}): TripRow {
  return {
    id: "T1",
    routeId: "R1",
    routeName: "Rute Aceh",
    outletsInRoute: JSON.stringify(["O1", "O2"]),
    salesUserId: "U1",
    salesUserName: "Budi Sales",
    vanLocationId: "V1",
    status: "IN_PROGRESS",
    plannedStartDate: "2026-08-20",
    plannedEndDate: null,
    actualStartAt: null,
    actualEndAt: null,
    notes: null,
    createdTz: "Asia/Jakarta",
    isActive: true,
    synced: true,
    ...over,
  };
}

/** Baris peninggalan sebelum tabel diperluas: hanya enam kolom working-set yang terisi. */
function makeRowLama(): TripRow {
  return makeRow({
    routeName: null,
    salesUserId: null,
    salesUserName: null,
    vanLocationId: null,
    status: null,
    plannedStartDate: null,
    createdTz: null,
  });
}

describe("tripToActive", () => {
  it("memproyeksikan baris ke working-set trip aktif (§15.1)", () => {
    expect(tripToActive(makeRow())).toEqual({
      id: "T1",
      routeId: "R1",
      outletsInRoute: ["O1", "O2"],
    });
  });

  it("tidak membocorkan kolom cache perangkat ke domain", () => {
    const domain = tripToActive(makeRow({ synced: false, status: "CLOSED" }));
    expect(domain).not.toHaveProperty("synced");
    expect(domain).not.toHaveProperty("isActive");
    expect(domain).not.toHaveProperty("status");
  });

  /**
   * Proyeksi §15.1 tidak boleh ikut membengkak hanya karena tabelnya diperluas — ia
   * kontrak `/sync/pull`, bukan cerminan kolom yang kebetulan ada.
   */
  it("tetap sempit meski tabel kini menyimpan bentuk §6.1 penuh", () => {
    expect(Object.keys(tripToActive(makeRow())).sort()).toEqual([
      "id",
      "outletsInRoute",
      "routeId",
    ]);
  });

  it("JSON rusak tidak melempar — daftar outlet jadi kosong", () => {
    // Satu baris cacat tidak boleh mematikan layar Sales yang sedang offline.
    expect(tripToActive(makeRow({ outletsInRoute: "{bukan json" })).outletsInRoute).toEqual([]);
  });

  it("JSON valid tapi bukan array juga tidak melempar", () => {
    expect(tripToActive(makeRow({ outletsInRoute: '{"a":1}' })).outletsInRoute).toEqual([]);
  });

  it("memetakan daftar dengan urutan terjaga", () => {
    expect(tripsToActive([makeRow({ id: "A" }), makeRow({ id: "B" })]).map((t) => t.id)).toEqual([
      "A",
      "B",
    ]);
  });
});

describe("tripToDomain", () => {
  it("memproyeksikan baris ke bentuk §6.1 penuh", () => {
    const trip = tripToDomain(makeRow());
    expect(trip.status).toBe("IN_PROGRESS");
    expect(trip.routeName).toBe("Rute Aceh");
    expect(trip.vanLocationId).toBe("V1");
    expect(trip.plannedStartDate).toBe("2026-08-20");
  });

  it("tidak membocorkan kolom cache perangkat", () => {
    const trip = tripToDomain(makeRow({ synced: false }));
    expect(trip).not.toHaveProperty("synced");
    expect(trip).not.toHaveProperty("isActive");
    expect(trip).not.toHaveProperty("outletsInRoute");
  });

  /**
   * Penjaga PALING penting di berkas ini. Baris lama tanpa status jatuh ke `PLANNED`,
   * bukan `IN_PROGRESS`: menebak ke arah "sedang berjalan" membuat layar menawarkan
   * pencatatan biaya & ambil cargo yang pasti ditolak server, dan sales baru mengetahuinya
   * setelah entri gagal di antrean — jauh dari tempat ia bisa berbuat apa-apa.
   */
  it("baris cache lama tanpa status jatuh ke PLANNED, bukan IN_PROGRESS", () => {
    expect(tripToDomain(makeRowLama()).status).toBe("PLANNED");
  });

  it("baris cache lama tanpa createdTz jatuh ke WIB", () => {
    expect(tripToDomain(makeRowLama()).createdTz).toBe("Asia/Jakarta");
  });

  it("memetakan daftar dengan urutan terjaga", () => {
    expect(tripsToDomain([makeRow({ id: "A" }), makeRow({ id: "B" })]).map((t) => t.id)).toEqual([
      "A",
      "B",
    ]);
  });
});

describe("activeTripToRow", () => {
  it("selalu menandai baris sebagai trip aktif hasil sync", () => {
    const row = activeTripToRow({ id: "T1", routeId: "R1", outletsInRoute: ["O1"] });
    expect(row.isActive).toBe(true);
    expect(row.synced).toBe(true);
  });

  it("round-trip domain → row → domain mempertahankan daftar outlet", () => {
    const trip = { id: "T1", routeId: "R1", outletsInRoute: ["O1", "O2", "O3"] };
    expect(tripToActive(activeTripToRow(trip) as TripRow)).toEqual(trip);
  });
});

describe("tripToRow", () => {
  const trip: Trip = {
    id: "T1",
    routeId: "R1",
    routeName: "Rute Aceh",
    salesUserId: "U1",
    salesUserName: "Budi Sales",
    vanLocationId: "V1",
    status: "IN_PROGRESS",
    plannedStartDate: "2026-08-20",
    plannedEndDate: null,
    actualStartAt: null,
    actualEndAt: null,
    notes: null,
    createdTz: "Asia/Makassar",
  };

  /**
   * `TripResponse` tidak membawa `outletsInRoute` (urutan kunjungan milik RUTE, bukan
   * trip), jadi daftarnya disediakan pemanggil dari baris yang sudah ada. Menuliskan
   * `"[]"` di sini akan MENGHAPUS daftar outlet yang justru dibutuhkan mutasi lapangan —
   * gejalanya baru muncul saat sales offline mencoba mencatat kunjungan.
   */
  it("menyimpan outletsInRoute dari pemanggil, bukan mengarang array kosong", () => {
    expect(tripToRow(trip, ["O1", "O2"]).outletsInRoute).toBe(JSON.stringify(["O1", "O2"]));
  });

  it("round-trip domain → row → domain mempertahankan seluruh medan §6.1", () => {
    expect(tripToDomain(tripToRow(trip, ["O1"]) as TripRow)).toEqual(trip);
  });

  it("zona dokumen dibawa apa adanya, tidak dipaksa ke WIB", () => {
    expect(tripToRow(trip, []).createdTz).toBe("Asia/Makassar");
  });
});
