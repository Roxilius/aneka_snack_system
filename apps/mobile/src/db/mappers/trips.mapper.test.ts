import { describe, expect, it } from "vitest";
import type { TripRow } from "../schema/trips";
import { activeTripToRow, tripToActive, tripsToActive } from "./trips.mapper";

function makeRow(over: Partial<TripRow> = {}): TripRow {
  return {
    id: "T1",
    routeId: "R1",
    outletsInRoute: JSON.stringify(["O1", "O2"]),
    status: "IN_PROGRESS",
    isActive: true,
    synced: true,
    ...over,
  };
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
