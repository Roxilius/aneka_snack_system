import { eq } from "drizzle-orm";
import type { SyncActiveTrip, Trip, UUID } from "@anekasnack/types";
import { db } from "../client";
import { trips } from "../schema/trips";
import {
  activeTripToRow,
  tripToActive,
  tripToDomain,
  tripToRow,
  tripsToActive,
} from "../mappers/trips.mapper";

/**
 * DAO cache trip.
 *
 * Dua bentuk keluaran, sesuai dua proyeksi di `mappers/trips.mapper.ts`: `SyncActiveTrip`
 * (working-set §15.1 untuk mutasi lapangan) dan `Trip` (bentuk §6.1 untuk layar).
 *
 * KONTRAK: keluaran DAO SELALU tipe DOMAIN, tak pernah `TripRow`.
 */
export const tripsDao = {
  /** Query trip yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`. */
  tripsQuery() {
    return db.select().from(trips);
  },

  /**
   * Query trip AKTIF saja — dipakai layar Trip lewat `useLiveQuery`, sehingga layarnya
   * ikut berubah sendiri begitu `saveCurrent` menulis hasil `GET /trips/current`.
   */
  activeTripQuery() {
    return db.select().from(trips).where(eq(trips.isActive, true));
  },

  /** Row hasil `tripsQuery()` → domain working-set. Dipakai hook reaktif. */
  toDomain: tripsToActive,

  /** Row hasil `activeTripQuery()` → domain §6.1 penuh. Dipakai hook layar Trip. */
  toTripDomain(rows: Parameters<typeof tripToDomain>[0][]): Trip[] {
    return rows.map(tripToDomain);
  },

  list(): SyncActiveTrip[] {
    return tripsToActive(this.tripsQuery().all());
  },

  /** Trip aktif tunggal (dipakai semua mutasi lapangan offline). */
  getActive(): SyncActiveTrip | null {
    const row = db.select().from(trips).where(eq(trips.isActive, true)).get();
    return row ? tripToActive(row) : null;
  },

  /** Trip aktif dalam bentuk §6.1 penuh — yang dibaca layar & usecase (butuh `status`). */
  getCurrent(): Trip | null {
    const row = db.select().from(trips).where(eq(trips.isActive, true)).get();
    return row ? tripToDomain(row) : null;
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

  /**
   * Simpan hasil `GET /trips/current` (§6.1).
   *
   * `outletsInRoute` DIPERTAHANKAN dari baris yang sudah ada, sebab `TripResponse` memang
   * tidak membawanya — urutan kunjungan milik RUTE, bukan trip. Menimpanya dengan array
   * kosong akan menghapus daftar outlet yang justru dibutuhkan mutasi lapangan offline,
   * dan kerusakannya baru terasa saat sales sudah di jalan tanpa jaringan.
   */
  saveCurrent(trip: Trip | null): void {
    db.update(trips).set({ isActive: false }).run();
    if (!trip) return;
    const lama = db.select().from(trips).where(eq(trips.id, trip.id)).get();
    const outlets = lama ? tripToActive(lama).outletsInRoute : ([] as UUID[]);
    const row = tripToRow(trip, outlets);
    db.insert(trips).values(row).onConflictDoUpdate({ target: trips.id, set: row }).run();
  },
};
