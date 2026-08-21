import { salesDashboardSchema } from "@anekasnack/contracts";
import type { SalesDashboard } from "@anekasnack/types";
import type { DashboardCacheInsert, DashboardCacheRow } from "../schema/dashboard";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk cache dashboard sales (UC-S-04).
 * SATU-SATUNYA titik mapping untuk tabel ini — lihat catatan di `catalog.mapper.ts`.
 * File MURNI, bisa diuji di Node.
 *
 * Beda dari mapper lain: pembacaan di sini MEMVALIDASI ULANG payload lewat
 * `salesDashboardSchema`, bukan sekadar `JSON.parse` lalu meng-cast.
 *
 * Alasannya bukan kecurigaan pada backend — yang menulis baris ini adalah respons yang
 * SUDAH lolos skema. Yang dijaga adalah cache yang lebih tua dari aplikasinya: pengguna
 * memperbarui APK, bentuk respons sudah berubah, tapi baris lama masih di perangkat.
 * Tanpa validasi, layar akan memajang `undefined` yang diformat menjadi "Rp 0" — angka
 * yang dipakai sales memutuskan apakah setorannya sudah benar, tampil meyakinkan padahal
 * tidak ada isinya. Payload yang tak lagi cocok lebih baik dianggap TIDAK ADA: layar
 * kosong yang jujur mendorong sales menarik-untuk-menyegarkan.
 *
 * Alasan yang sama dengan `parseJsonArray` di `json.ts` — cache rusak tidak boleh
 * melempar, sebab kejadiannya di tangan sales, offline, di lapangan.
 */

/** Baris cache → domain, beserta waktu pengambilannya. `null` = tidak ada / tidak lagi cocok. */
export function dashboardToDomain(
  row: DashboardCacheRow | undefined,
): { data: SalesDashboard; fetchedAt: string } | null {
  if (!row) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(row.payload);
  } catch {
    return null;
  }
  const parsed = salesDashboardSchema.safeParse(raw);
  return parsed.success ? { data: parsed.data, fetchedAt: row.fetchedAt } : null;
}

/**
 * Hasil `dashboardQuery()` → domain. `useLiveQuery` selalu menyerahkan ARRAY, sedangkan
 * tabelnya berkunci konstanta sehingga isinya paling banyak satu baris.
 */
export function dashboardRowsToDomain(
  rows: DashboardCacheRow[],
): { data: SalesDashboard; fetchedAt: string } | null {
  return dashboardToDomain(rows[0]);
}

export function dashboardToRow(
  key: string,
  data: SalesDashboard,
  fetchedAt: string,
): DashboardCacheInsert {
  return { key, payload: JSON.stringify(data), fetchedAt };
}
