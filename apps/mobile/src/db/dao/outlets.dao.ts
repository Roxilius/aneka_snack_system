import type { Outlet } from "@anekasnack/types";
import { and, eq, notInArray } from "drizzle-orm";
import { db } from "../client";
import { outlets } from "../schema/outlets";
import { outletToRow, outletsToDomain } from "../mappers/outlets.mapper";

/**
 * DAO cache outlet yang di-assign ke sales (dari `/sync/pull`).
 *
 * Harga TIDAK lagi di sini: outlet hanya membawa `priceCodeId`, dan isinya milik
 * `priceCodesDao` (§4.6). DAO yang dulu memegang `outlet_product_prices` ikut hilang
 * bersama tabelnya.
 *
 * KONTRAK: yang keluar dari DAO adalah tipe DOMAIN, bukan `OutletRow`. Satu-satunya
 * pengecualian adalah `*Query()` — `useLiveQuery` menuntut query builder yang belum
 * dieksekusi; pemanggilnya WAJIB melewatkan hasilnya ke `toDomain()`.
 */
export const outletsDao = {
  /** Query outlet yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`. */
  outletsQuery() {
    return db.select().from(outlets);
  },

  /** Row hasil `outletsQuery()` → domain. Dipakai hook reaktif. */
  toDomain: outletsToDomain,

  list(): Outlet[] {
    return outletsToDomain(this.outletsQuery().all());
  },

  upsertMany(items: Outlet[]): void {
    for (const outlet of items) {
      const row = outletToRow(outlet);
      db.insert(outlets).values(row).onConflictDoUpdate({ target: outlets.id, set: row }).run();
    }
  },

  /**
   * Potret `/sync/pull` — lihat alasan lengkapnya di `catalog.dao.replaceProducts`.
   *
   * Di tabel ini pagar `synced = false` bukan kehati-hatian teoretis: outlet yang
   * didaftarkan sales dari lapangan (UC-S-05) hidup di sini sebagai baris lokal sampai
   * `POST /outlets` terkirim. Menghapusnya berarti membuang calon pelanggan yang baru
   * ditemukan, dan tidak ada tempat lain untuk memulihkannya.
   */
  replaceAll(items: Outlet[]): void {
    this.upsertMany(items);
    const ids = items.map((outlet) => outlet.id);
    db.delete(outlets)
      .where(and(eq(outlets.synced, true), ids.length ? notInArray(outlets.id, ids) : undefined))
      .run();
  },

  count(): number {
    return this.outletsQuery().all().length;
  },
};
