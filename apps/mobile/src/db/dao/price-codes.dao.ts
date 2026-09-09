import type { PriceCodeOption, SyncPriceCodeItem } from "@anekasnack/types";
import { notInArray, sql } from "drizzle-orm";
import { db } from "../client";
import { priceCodeItems, priceCodes } from "../schema/price-codes";
import {
  priceCodeItemToRow,
  priceCodeItemsToDomain,
  priceCodeToRow,
  priceCodesToDomain,
} from "../mappers/price-codes.mapper";

/**
 * DAO cache isi price code (dari `/sync/pull` §15.1, model harga §4.6).
 *
 * KONTRAK: yang keluar dari DAO adalah tipe DOMAIN (`SyncPriceCodeItem`), bukan
 * `PriceCodeItemRow`. Satu-satunya pengecualian adalah `itemsQuery()` — `useLiveQuery`
 * menuntut query builder yang belum dieksekusi; pemanggilnya WAJIB melewatkan hasilnya
 * ke `toDomain()`.
 *
 * Tidak ada resolusi harga di sini: aturan "terdaftar → harga code, tidak terdaftar →
 * basePrice, outlet tanpa code → basePrice" hidup di `@anekasnack/calc` yang ber-test.
 * DAO hanya menyimpan bahan bakunya.
 */
export const priceCodesDao = {
  /** Query isi price code yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`. */
  itemsQuery() {
    return db.select().from(priceCodeItems);
  },

  /** Row hasil `itemsQuery()` → domain. Dipakai hook reaktif. */
  toDomain: priceCodeItemsToDomain,

  listItems(): SyncPriceCodeItem[] {
    return priceCodeItemsToDomain(this.itemsQuery().all());
  },

  /**
   * Potret `/sync/pull` — lihat alasan lengkapnya di `catalog.dao.replaceProducts`.
   *
   * Inilah koleksi yang paling menuntut pembuangan: harga yang DICABUT owner dari sebuah
   * price code menghilang begitu saja dari potret, dan dengan upsert saja barisnya tetap
   * hidup di perangkat — sales akan membacakan harga yang sudah tidak berlaku ke
   * pelanggan, tanpa satu pun tanda di layar bahwa angkanya basi.
   *
   * Kuncinya gabungan, sehingga yang dibandingkan adalah PASANGAN (price code, produk) —
   * bukan salah satunya. Membandingkan `productId` saja akan menghapus harga produk yang
   * sama di price code lain yang kebetulan tidak ikut terkirim.
   */
  replaceItems(items: SyncPriceCodeItem[]): void {
    this.upsertItems(items);
    const keys = items.map((item) => `${item.priceCodeId}:${item.productId}`);
    db.delete(priceCodeItems)
      .where(
        keys.length
          ? notInArray(
              sql`${priceCodeItems.priceCodeId} || ':' || ${priceCodeItems.productId}`,
              keys,
            )
          : undefined,
      )
      .run();
  },

  /** Upsert batch per (priceCodeId, productId) — tanpa membuang apa pun. */
  upsertItems(items: SyncPriceCodeItem[]): void {
    for (const item of items) {
      const row = priceCodeItemToRow(item);
      db.insert(priceCodeItems)
        .values(row)
        .onConflictDoUpdate({
          target: [priceCodeItems.priceCodeId, priceCodeItems.productId],
          set: row,
        })
        .run();
    }
  },

  count(): number {
    return this.itemsQuery().all().length;
  },

  // ── Golongan harga sebagai PILIHAN (UC-S-05) ───────────────────────────────
  // Terpisah dari isi di atas: yang di bawah ini label untuk dipilih orang, yang di atas
  // harga untuk dihitung mesin. Keduanya datang dari muatan sinkron yang sama.

  /** Query golongan yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`. */
  optionsQuery() {
    return db.select().from(priceCodes).orderBy(priceCodes.code);
  },

  /** Row hasil `optionsQuery()` → domain. Dipakai hook reaktif. */
  optionsToDomain: priceCodesToDomain,

  listOptions(): PriceCodeOption[] {
    return priceCodesToDomain(this.optionsQuery().all());
  },

  /**
   * Potret golongan harga. Alasannya sama dengan `provincesDao.replaceAll`, termasuk
   * penjagaan muatan kosong: golongan yang DICABUT owner memang harus lenyap dari pemilih,
   * tetapi potret kosong jauh lebih mungkin berarti backend belum memasang bagian itu.
   *
   * Yang TIDAK ikut terhapus adalah `price_code_items` — harga outlet lama tetap dibutuhkan
   * resolver meski golongannya tak lagi boleh dipilih pada outlet baru.
   */
  replaceOptions(items: PriceCodeOption[]): void {
    if (items.length === 0) return;
    for (const option of items) {
      const row = priceCodeToRow(option);
      db.insert(priceCodes).values(row).onConflictDoUpdate({ target: priceCodes.id, set: row }).run();
    }
    db.delete(priceCodes)
      .where(
        notInArray(
          priceCodes.id,
          items.map((o) => o.id),
        ),
      )
      .run();
  },
};
