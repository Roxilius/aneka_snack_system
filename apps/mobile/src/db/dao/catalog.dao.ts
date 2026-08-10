import type { Product } from "@anekasnack/types";
import { db } from "../client";
import { products } from "../schema/catalog";
import { productToRow, productsToDomain } from "../mappers/catalog.mapper";

/**
 * DAO baca/tulis cache produk. Screen mengakses lewat hooks → DAO (bukan DB langsung).
 *
 * KONTRAK: yang keluar dari DAO adalah tipe DOMAIN (`Product`), bukan `ProductRow`.
 * Satu-satunya pengecualian adalah `productsQuery()` — `useLiveQuery` menuntut query
 * builder yang belum dieksekusi, jadi bentuk row tak terhindarkan di sana; pemanggilnya
 * WAJIB melewatkan hasilnya ke `toDomain()`.
 */
export const catalogDao = {
  /**
   * Query produk yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`.
   * Menghasilkan `ProductRow[]`; petakan dengan `toDomain()` sebelum dipakai layar.
   */
  productsQuery() {
    return db.select().from(products);
  },

  /** Row hasil `productsQuery()` → domain. Dipakai hook reaktif. */
  toDomain: productsToDomain,

  listProducts(): Product[] {
    return productsToDomain(this.productsQuery().all());
  },

  /** Upsert batch (dari seed mock atau `/sync/pull`). */
  upsertProducts(items: Product[]): void {
    for (const product of items) {
      const row = productToRow(product);
      db.insert(products).values(row).onConflictDoUpdate({ target: products.id, set: row }).run();
    }
  },

  count(): number {
    return this.productsQuery().all().length;
  },
};
