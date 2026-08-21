import type { Receivable } from "@anekasnack/types";
import { notInArray } from "drizzle-orm";
import { db } from "../client";
import { receivables } from "../schema/receivables";
import { receivableToRow, receivablesToDomain } from "../mappers/receivables.mapper";

/**
 * DAO cache piutang per outlet.
 * KONTRAK: keluaran DAO adalah tipe DOMAIN, bukan row (lihat `catalog.dao.ts`).
 */
export const receivablesDao = {
  /** Query piutang yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`. */
  receivablesQuery() {
    return db.select().from(receivables);
  },

  /** Row hasil `receivablesQuery()` → domain. Dipakai hook reaktif. */
  toDomain: receivablesToDomain,

  list(): Receivable[] {
    return receivablesToDomain(this.receivablesQuery().all());
  },

  /**
   * Potret `/sync/pull` — lihat alasan lengkapnya di `catalog.dao.replaceProducts`.
   *
   * Tanpa pagar `synced`: tabel ini tidak pernah punya baris buatan perangkat, ia
   * seluruhnya rekap milik server. Dan pembuangannya WAJIB: potret hanya memuat outlet
   * yang masih berutang — outlet yang sudah melunasi ABSEN, bukan dikirim bernilai nol.
   * Dengan upsert saja, piutang yang sudah lunas akan menetap dan ditagihkan lagi.
   */
  replaceAll(items: Receivable[]): void {
    this.upsertMany(items);
    const ids = items.map((receivable) => receivable.outletId);
    db.delete(receivables)
      .where(ids.length ? notInArray(receivables.outletId, ids) : undefined)
      .run();
  },

  upsertMany(items: Receivable[]): void {
    for (const receivable of items) {
      const row = receivableToRow(receivable);
      db.insert(receivables)
        .values(row)
        .onConflictDoUpdate({ target: receivables.outletId, set: row })
        .run();
    }
  },
};
