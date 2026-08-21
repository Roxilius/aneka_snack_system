import type {
  Activity,
  ActivityKind,
  ActivityPhoto,
  ActivityServiceType,
  ActivityStatus,
} from "@anekasnack/types";
import type { ActivityInsert, ActivityRow } from "../schema/activities";
import { parseJsonArray } from "./json";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk kunjungan (§7). SATU-SATUNYA titik mapping
 * untuk entity ini — lihat catatan di `catalog.mapper.ts`.
 *
 * File ini MURNI (hanya impor tipe, tak menyentuh `db/client` maupun driver) sehingga
 * bisa diuji di Node bersama `src/core/**`.
 *
 * Tanpa parameter `synced` seperti mapper dokumen lapangan: tabelnya memang tak punya
 * kolom itu — belum ada jalur tulis yang bisa melahirkan baris di perangkat (T-2).
 */
export function activityToDomain(row: ActivityRow): Activity {
  return {
    id: row.id,
    tripId: row.tripId,
    // Kolom `text` polos di SQLite; vocabulary-nya dijaga backend + skema contracts.
    kind: row.kind as ActivityKind,
    serviceType: row.serviceType as ActivityServiceType,
    outletId: row.outletId,
    outletName: row.outletName,
    salesUserId: row.salesUserId,
    salesUserName: row.salesUserName,
    status: row.status as ActivityStatus,
    checkInAt: row.checkInAt,
    checkInLat: row.checkInLat,
    checkInLng: row.checkInLng,
    completedAt: row.completedAt,
    canceledAt: row.canceledAt,
    cancelReason: row.cancelReason,
    notes: row.notes,
    // Kolom NULL → daftar KOSONG, bukan null: pemakainya hanya pernah bertanya "berapa
    // fotonya", dan dua bentuk ketiadaan yang harus diperiksa dua kali hanya melahirkan
    // cabang yang terlupa di satu tempat.
    photos: parseJsonArray<ActivityPhoto>(row.photos),
    createdTz: row.createdTz,
  };
}

export function activitiesToDomain(rows: ActivityRow[]): Activity[] {
  return rows.map(activityToDomain);
}

export function activityToRow(activity: Activity): ActivityInsert {
  return {
    id: activity.id,
    tripId: activity.tripId,
    kind: activity.kind,
    serviceType: activity.serviceType,
    outletId: activity.outletId ?? null,
    outletName: activity.outletName ?? null,
    salesUserId: activity.salesUserId,
    salesUserName: activity.salesUserName ?? null,
    status: activity.status,
    checkInAt: activity.checkInAt,
    checkInLat: activity.checkInLat ?? null,
    checkInLng: activity.checkInLng ?? null,
    completedAt: activity.completedAt ?? null,
    canceledAt: activity.canceledAt ?? null,
    cancelReason: activity.cancelReason ?? null,
    notes: activity.notes ?? null,
    // Daftar kosong disimpan sebagai NULL, bukan "[]": keduanya dibaca sama oleh
    // `parseJsonArray`, dan NULL adalah bentuk yang sudah dipakai kolom opsional lain.
    photos: activity.photos && activity.photos.length > 0 ? JSON.stringify(activity.photos) : null,
    createdTz: activity.createdTz,
  };
}
