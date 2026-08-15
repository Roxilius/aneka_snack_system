import type { SyncActiveTrip, Trip, TripStatus, UUID } from "@anekasnack/types";
import type { TripInsert, TripRow } from "../schema/trips";
import { parseJsonArray } from "./json";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk Trip.
 *
 * Ada DUA proyeksi, dan keduanya sengaja dipertahankan berdampingan:
 *
 * - `tripToActive` → `SyncActiveTrip` (§15.1: id, routeId, outletsInRoute). Itulah working-set
 *   yang dipakai mutasi lapangan, dan `syncCache` masih mengisinya lewat jalur ini.
 * - `tripToDomain` → `Trip` (§6.1) — bentuk lengkap untuk LAYAR. Dibutuhkan karena layar harus
 *   menyebut STATUS: biaya, ambil cargo, dan titip hanya sah pada `IN_PROGRESS`, dan layar yang
 *   tak tahu statusnya akan menawarkan aksi yang pasti ditolak server.
 *
 * Menyatukannya jadi satu proyeksi terdengar rapi tapi salah: `SyncActiveTrip` adalah kontrak
 * `/sync/pull` yang tidak boleh ikut membengkak hanya karena layar butuh lebih banyak kolom.
 *
 * File ini MURNI (hanya impor tipe) sehingga bisa diuji di Node.
 */

/**
 * Zona jatuh-balik untuk baris cache yang lahir SEBELUM `created_tz` ada di tabel ini.
 * Alasan menuliskannya di sini alih-alih mengimpor dari `@anekasnack/format` sama persis
 * dengan yang ada di `invoices.mapper.ts`.
 */
const DEFAULT_CREATED_TZ = "Asia/Jakarta";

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

/**
 * Baris → `Trip` utuh (§6.1).
 *
 * Baris cache lama hanya punya enam kolom working-set, jadi hampir semua medan di bawah
 * bisa null. Yang tidak boleh ditebak adalah `status`: trip tanpa status jatuh ke
 * `PLANNED`, bukan `IN_PROGRESS` — menebak ke arah "sedang berjalan" akan membuat layar
 * menawarkan pencatatan biaya yang pasti ditolak server, dan sales baru tahu setelah
 * entri gagal di antrean.
 */
export function tripToDomain(row: TripRow): Trip {
  return {
    id: row.id,
    routeId: row.routeId,
    routeName: row.routeName,
    salesUserId: row.salesUserId ?? "",
    salesUserName: row.salesUserName,
    vanLocationId: row.vanLocationId ?? "",
    status: (row.status as TripStatus | null) ?? "PLANNED",
    plannedStartDate: row.plannedStartDate ?? "",
    plannedEndDate: row.plannedEndDate,
    actualStartAt: row.actualStartAt,
    actualEndAt: row.actualEndAt,
    notes: row.notes,
    createdTz: row.createdTz ?? DEFAULT_CREATED_TZ,
  };
}

export function tripsToDomain(rows: TripRow[]): Trip[] {
  return rows.map(tripToDomain);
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

/**
 * `Trip` utuh → row, untuk hasil `GET /trips/current`.
 *
 * `outletsInRoute` TIDAK ikut: `TripResponse` backend memang tidak membawanya (urutan
 * kunjungan datang dari rute, bukan dari trip). Karena itu pemanggil menyediakannya
 * sendiri — biasanya dari baris yang sudah ada — dan menuliskan `"[]"` di sini akan
 * MENGHAPUS daftar outlet yang justru dibutuhkan mutasi lapangan.
 */
export function tripToRow(trip: Trip, outletsInRoute: UUID[]): TripInsert {
  return {
    id: trip.id,
    routeId: trip.routeId,
    routeName: trip.routeName ?? null,
    outletsInRoute: JSON.stringify(outletsInRoute),
    salesUserId: trip.salesUserId,
    salesUserName: trip.salesUserName ?? null,
    vanLocationId: trip.vanLocationId,
    status: trip.status,
    plannedStartDate: trip.plannedStartDate,
    plannedEndDate: trip.plannedEndDate ?? null,
    actualStartAt: trip.actualStartAt ?? null,
    actualEndAt: trip.actualEndAt ?? null,
    notes: trip.notes ?? null,
    createdTz: trip.createdTz,
    isActive: true,
    synced: true,
  };
}
