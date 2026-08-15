import type { Receivable } from "@anekasnack/types";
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
