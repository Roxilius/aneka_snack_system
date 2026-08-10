import { eq } from "drizzle-orm";
import type { SyncActiveTrip } from "@anekasnack/types";
import { db } from "../client";
import { trips } from "../schema/trips";
import { activeTripToRow, tripToActive, tripsToActive } from "../mappers/trips.mapper";

/**
 * DAO cache trip. Fondasi: satu trip aktif dari `/sync/pull`.
 * KONTRAK: keluaran DAO adalah tipe DOMAIN (`SyncActiveTrip`), bukan `TripRow`.
 */
export const tripsDao = {
  /** Query trip yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`. */
  tripsQuery() {
    return db.select().from(trips);
  },

  /** Row hasil `tripsQuery()` → domain. Dipakai hook reaktif. */
  toDomain: tripsToActive,

  list(): SyncActiveTrip[] {
    return tripsToActive(this.tripsQuery().all());
  },

  /** Trip aktif tunggal (dipakai semua mutasi lapangan offline). */
  getActive(): SyncActiveTrip | null {
    const row = db.select().from(trips).where(eq(trips.isActive, true)).get();
    return row ? tripToActive(row) : null;
  },

  /**
   * Set trip aktif dari `/sync/pull` (upsert + tandai aktif; trip lama di-nonaktifkan).
   * `null` → tak ada trip aktif (mis. antar-trip). Tidak menghapus riwayat trip lain.
   */
  setActive(trip: SyncActiveTrip | null): void {
    db.update(trips).set({ isActive: false }).run();
    if (!trip) return;
    const row = activeTripToRow(trip);
    db.insert(trips).values(row).onConflictDoUpdate({ target: trips.id, set: row }).run();
  },
};
