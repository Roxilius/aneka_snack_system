import type { SyncActiveTrip, UUID } from "@anekasnack/types";
import type { TripInsert, TripRow } from "../schema/trips";
import { parseJsonArray } from "./json";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk Trip.
 *
 * Domainnya sengaja `SyncActiveTrip` (§15.1: id, routeId, outletsInRoute) — itulah
 * proyeksi yang benar-benar dipakai mutasi lapangan. Kolom `status`/`isActive`/`synced`
 * adalah urusan cache perangkat, bukan kontrak domain, jadi tidak ikut keluar.
 *
 * File ini MURNI (hanya impor tipe) sehingga bisa diuji di Node.
 */

export function tripToActive(row: TripRow): SyncActiveTrip {
  return {
    id: row.id,
    routeId: row.routeId,
    // Kolom JSON string — dibaca defensif, lihat `parseJsonArray`.
    outletsInRoute: parseJsonArray<UUID>(row.outletsInRoute),
  };
}

export function tripsToActive(rows: TripRow[]): SyncActiveTrip[] {
  return rows.map(tripToActive);
}

/** Domain → row. Selalu menandai baris sebagai trip AKTIF hasil `/sync/pull`. */
export function activeTripToRow(trip: SyncActiveTrip): TripInsert {
  return {
    id: trip.id,
    routeId: trip.routeId,
    outletsInRoute: JSON.stringify(trip.outletsInRoute),
    isActive: true,
    synced: true,
  };
}
