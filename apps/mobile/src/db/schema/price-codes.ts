import { sqliteTable, text, integer, primaryKey } from "drizzle-orm/sqlite-core";

/**
 * Golongan harga sebagai PILIHAN — id, kode, nama, tanpa isinya (UC-S-05, 2 Sep 2026).
 *
 * Tabel TERSENDIRI dari `price_code_items` di bawah, dan bukan sekadar kerapian: yang ini
 * LABEL untuk dipilih orang di form outlet baru, yang itu HARGA yang dipakai resolver saat
 * menghitung. Menyatukannya berarti nama golongan tersimpan berulang di setiap baris
 * harga — puluhan salinan yang bisa saling menyimpang.
 *
 * Sales tetap tidak berhak MEMANGGIL endpoint price code (V003); daftar ini datang lewat
 * muatan `/sync/pull` yang lingkupnya ditetapkan server.
 */
export const priceCodes = sqliteTable("price_codes", {
  id: text("id").primaryKey(),
  code: text("code").notNull(),
  name: text("name").notNull(),
});

export type PriceCodeRow = typeof priceCodes.$inferSelect;
export type PriceCodeInsert = typeof priceCodes.$inferInsert;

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
