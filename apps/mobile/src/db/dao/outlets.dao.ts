import type { Outlet, OutletProductPrice } from "@anekasnack/types";
import { db } from "../client";
import { outlets, outletProductPrices } from "../schema/outlets";
import {
  outletPriceToRow,
  outletPricesToDomain,
  outletToRow,
  outletsToDomain,
} from "../mappers/outlets.mapper";

/**
 * DAO cache outlet + harga per-outlet (dari `/sync/pull`).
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

  pricesQuery() {
    return db.select().from(outletProductPrices);
  },

  pricesToDomain: outletPricesToDomain,

  listPrices(): OutletProductPrice[] {
    return outletPricesToDomain(this.pricesQuery().all());
  },

  upsertMany(items: Outlet[]): void {
    for (const outlet of items) {
      const row = outletToRow(outlet);
      db.insert(outlets).values(row).onConflictDoUpdate({ target: outlets.id, set: row }).run();
    }
  },

  upsertPrices(items: OutletProductPrice[]): void {
    for (const price of items) {
      const row = outletPriceToRow(price);
      db.insert(outletProductPrices)
        .values(row)
        .onConflictDoUpdate({
          target: [outletProductPrices.outletId, outletProductPrices.productId],
          set: row,
        })
        .run();
    }
  },

  count(): number {
    return this.outletsQuery().all().length;
  },
};
