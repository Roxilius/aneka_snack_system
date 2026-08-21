import type { Product } from "@anekasnack/types";
import { and, eq, notInArray } from "drizzle-orm";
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

  /** Upsert batch (dari seed mock atau penulisan satuan). */
  upsertProducts(items: Product[]): void {
    for (const product of items) {
      const row = productToRow(product);
      db.insert(products).values(row).onConflictDoUpdate({ target: products.id, set: row }).run();
    }
  },

  /**
   * Potret `/sync/pull`: tulis semuanya, lalu BUANG baris server yang tidak lagi disebut
   * potret itu. Aman karena server selalu mengirim potret PENUH (§15.1 — `since`
   * diterima tapi tidak menyaring); begitu delta sungguhan ditegakkan, method ini WAJIB
   * ditinjau ulang, sebab "tidak disebut" akan berarti "tidak berubah", bukan "dihapus".
   *
   * Urutannya sengaja tulis-dulu-baru-buang, bukan kosongkan-lalu-tulis: bila sinkron
   * putus di tengah, perangkat tidak pernah berada dalam keadaan tanpa katalog sama
   * sekali — dan `syncedAt` yang belum ditulis membuat pull berikutnya mengulang penuh.
   *
   * Baris `synced = false` TIDAK PERNAH disentuh: itu catatan yang lahir di perangkat dan
   * belum terkirim, dan server memang belum bisa menyebutnya.
   */
  replaceProducts(items: Product[]): void {
    this.upsertProducts(items);
    const ids = items.map((product) => product.id);
    db.delete(products)
      .where(and(eq(products.synced, true), ids.length ? notInArray(products.id, ids) : undefined))
      .run();
  },

  count(): number {
    return this.productsQuery().all().length;
  },
};
