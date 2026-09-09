import type { SyncProvince } from "@anekasnack/types";
import type { ProvinceInsert, ProvinceRow } from "../schema/provinces";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk provinsi. SATU-SATUNYA titik mapping untuk
 * entity ini — lihat catatan di `catalog.mapper.ts`.
 *
 * Tipe domainnya `SyncProvince`, bukan `Province`: yang sampai ke perangkat memang tanpa
 * kode wilayah BPS, dan memakai tipe yang lebih gemuk berarti setiap pembacanya harus
 * menangani sebuah field yang dijamin tidak pernah ada.
 *
 * File ini MURNI (hanya impor tipe) sehingga bisa diuji di Node bersama `src/core/**`.
 */
export function provinceToDomain(row: ProvinceRow): SyncProvince {
  return { id: row.id, name: row.name };
}

export function provincesToDomain(rows: ProvinceRow[]): SyncProvince[] {
  return rows.map(provinceToDomain);
}

export function provinceToRow(province: SyncProvince): ProvinceInsert {
  return { id: province.id, name: province.name };
}
