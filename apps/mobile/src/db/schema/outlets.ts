import { sqliteTable, text, integer, real, primaryKey } from "drizzle-orm/sqlite-core";

/** Cache outlet yang di-assign ke sales (dari `/sync/pull`). BASE ikut DTO backend. */
export const outlets = sqliteTable("outlets", {
  id: text("id").primaryKey(),
  // NULLABLE mengikuti backend: `outlets.code` di Postgres tidak NOT NULL — outlet hasil
  // pendaftaran sales belum punya kode sampai owner memberinya.
  code: text("code"),
  name: text("name").notNull(),
  address: text("address").notNull(),
  city: text("city").notNull(),
  // Provinsi jadi master data di backend (V001), tapi NAMANYA ikut didenormalisasi ke
  // sini: sales membaca alamat outlet saat offline, dan menyinkronkan satu tabel
  // provinsi lagi demi satu label bukan biaya yang dibayar apa pun.
  provinceId: text("province_id").notNull(),
  // Nullable meski backend selalu mengirimnya: `Outlet.provinceName` adalah field
  // hasil join yang opsional di kontrak, dan menaruh "" saat ia absen berarti
  // menyimpan label palsu yang tak bisa dibedakan dari provinsi bernama kosong.
  provinceName: text("province_name"),
  contactPerson: text("contact_person"),
  contactPhone: text("contact_phone"),
  latitude: real("latitude"),
  longitude: real("longitude"),
  status: text("status").notNull(),
  synced: integer("synced", { mode: "boolean" }).notNull().default(true),
});

/** Harga per (outlet, produk) — composite PK. */
export const outletProductPrices = sqliteTable(
  "outlet_product_prices",
  {
    outletId: text("outlet_id").notNull(),
    productId: text("product_id").notNull(),
    price: integer("price").notNull(),
    effectiveFrom: text("effective_from"),
  },
  (t) => ({ pk: primaryKey({ columns: [t.outletId, t.productId] }) }),
);

export type OutletRow = typeof outlets.$inferSelect;
export type OutletInsert = typeof outlets.$inferInsert;
export type OutletPriceRow = typeof outletProductPrices.$inferSelect;
export type OutletPriceInsert = typeof outletProductPrices.$inferInsert;
