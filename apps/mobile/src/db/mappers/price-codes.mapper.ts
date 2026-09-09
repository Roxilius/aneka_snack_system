import type { PriceCodeOption, SyncPriceCodeItem } from "@anekasnack/types";
import type {
  PriceCodeInsert,
  PriceCodeItemInsert,
  PriceCodeItemRow,
  PriceCodeRow,
} from "../schema/price-codes";

/**
 * Golongan harga sebagai PILIHAN (UC-S-05) — terpisah dari isinya di bawah, dengan alasan
 * yang sama seperti tabelnya: yang ini label untuk dipilih orang, yang itu harga untuk
 * dihitung mesin.
 */
export function priceCodeToDomain(row: PriceCodeRow): PriceCodeOption {
  return { id: row.id, code: row.code, name: row.name };
}

export function priceCodesToDomain(rows: PriceCodeRow[]): PriceCodeOption[] {
  return rows.map(priceCodeToDomain);
}

export function priceCodeToRow(option: PriceCodeOption): PriceCodeInsert {
  return { id: option.id, code: option.code, name: option.name };
}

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
