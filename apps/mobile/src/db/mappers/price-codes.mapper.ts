import type { SyncPriceCodeItem } from "@anekasnack/types";
import type { PriceCodeItemInsert, PriceCodeItemRow } from "../schema/price-codes";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk isi price code (§4.6).
 *
 * Tipe domainnya `SyncPriceCodeItem` dari `@anekasnack/types` — TIDAK didefinisikan
 * ulang di sini meski isinya hanya tiga field. Ia bentuk yang sama persis yang diterima
 * `createPriceResolver` (`@anekasnack/calc`), jadi apa yang keluar dari cache bisa
 * langsung masuk ke resolver tanpa satu pun konversi yang bisa salah.
 *
 * File ini MURNI (hanya impor tipe, tak menyentuh `db/client` maupun driver) sehingga
 * bisa diuji di Node bersama `src/core/**`.
 */

export function priceCodeItemToDomain(row: PriceCodeItemRow): SyncPriceCodeItem {
  return {
    priceCodeId: row.priceCodeId,
    productId: row.productId,
    price: row.price,
  };
}

export function priceCodeItemsToDomain(rows: PriceCodeItemRow[]): SyncPriceCodeItem[] {
  return rows.map(priceCodeItemToDomain);
}

export function priceCodeItemToRow(item: SyncPriceCodeItem): PriceCodeItemInsert {
  return {
    priceCodeId: item.priceCodeId,
    productId: item.productId,
    price: item.price,
  };
}
