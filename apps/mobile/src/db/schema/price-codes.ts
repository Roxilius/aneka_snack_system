import { sqliteTable, text, integer, primaryKey } from "drizzle-orm/sqlite-core";

/**
 * Isi price code yang dibawa `/sync/pull` (§4.6) — harga sebagian produk di dalam satu
 * daftar harga bernama. Outlet menunjuk daftarnya lewat `outlets.price_code_id`.
 *
 * Menggantikan `outlet_product_prices` (harga per pasangan outlet×produk): satu golongan
 * pelanggan yang dipakai 40 outlet dulu tersimpan 40 kali di perangkat, dan menaikkan
 * harga grosir berarti 40 baris yang bisa saling menyimpang.
 *
 * TANPA dimensi waktu — penjadwalan harga di luar cakupan (§4.6), dan invoice yang sudah
 * terbit menyimpan harganya sendiri.
 */
export const priceCodeItems = sqliteTable(
  "price_code_items",
  {
    priceCodeId: text("price_code_id").notNull(),
    productId: text("product_id").notNull(),
    price: integer("price").notNull(),
  },
  (t) => ({ pk: primaryKey({ columns: [t.priceCodeId, t.productId] }) }),
);

export type PriceCodeItemRow = typeof priceCodeItems.$inferSelect;
export type PriceCodeItemInsert = typeof priceCodeItems.$inferInsert;
