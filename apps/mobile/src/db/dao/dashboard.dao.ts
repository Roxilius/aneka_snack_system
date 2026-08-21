import type { SalesDashboard } from "@anekasnack/types";
import { db } from "../client";
import { dashboardCache } from "../schema/dashboard";
import { dashboardRowsToDomain, dashboardToRow } from "../mappers/dashboard.mapper";

/**
 * DAO cache dashboard sales (UC-S-04 Alt-A: offline tetap memajang angka terakhir).
 * KONTRAK: keluaran DAO adalah tipe DOMAIN, bukan row (lihat `catalog.dao.ts`).
 *
 * Kuncinya konstanta — endpoint ini menjawab satu pertanyaan dan hanya satu, sejak
 * `?period=` dihapus (19 Agu 2026). Tabelnya tetap punya kolom kunci alih-alih menjadi
 * tabel satu-baris tanpa primary key: baris kedua yang kelak muncul karena bug harus
 * bertabrakan di kunci, bukan menumpuk diam-diam dan membuat `[0]` memilih salah satunya.
 */
const KUNCI = "sales";

export const dashboardDao = {
  /**
   * Query cache yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`.
   *
   * Tanpa `where`: isinya paling banyak satu baris, dan menyaringnya per kunci hanya
   * menambah satu tempat lagi yang harus mengetahui nilai konstanta itu.
   */
  dashboardQuery() {
    return db.select().from(dashboardCache);
  },

  /** Row hasil `dashboardQuery()` → domain. Dipakai hook reaktif. */
  toDomain: dashboardRowsToDomain,

  /** Tulis-tembus hasil `GET /dashboard/sales`. */
  save(data: SalesDashboard, fetchedAt: string): void {
    const row = dashboardToRow(KUNCI, data, fetchedAt);
    db.insert(dashboardCache)
      .values(row)
      .onConflictDoUpdate({ target: dashboardCache.key, set: row })
      .run();
  },
};
