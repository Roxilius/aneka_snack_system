import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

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
  // Daftar harga yang dipakai outlet ini (§4.6). NULL = seluruh produk memakai
  // `products.base_price`; outlet hasil pendaftaran sales lahir begitu. Yang disimpan
  // hanya ID-nya: nama golongan harga tidak ikut karena sales memang tidak berhak
  // melihat daftar golongan harga beserta aturannya (UC-S-01 Alt-B).
  priceCodeId: text("price_code_id"),
  contactPerson: text("contact_person"),
  contactPhone: text("contact_phone"),
  latitude: real("latitude"),
  longitude: real("longitude"),
  status: text("status").notNull(),
  synced: integer("synced", { mode: "boolean" }).notNull().default(true),
  // Kapan baris LOKAL ini dibuat (UC-S-05) — NULL pada baris yang datang dari server.
  //
  // Ada semata untuk penyapu di `sync/engine.ts`: outlet yang didaftarkan di luar trip tak
  // menempel rute mana pun, jadi ia tak pernah kembali dari `/sync/pull` sementara pagar
  // `synced = false` membuatnya kebal sapuan potret. Tanpa penanda umur, penyapunya hanya
  // bisa bersandar pada "tak ada entri antrean" — dan itu juga benar sesaat setelah
  // kirimannya BERHASIL, sehingga outlet yang sah terbuang di antara push dan pull.
  localCreatedAt: text("local_created_at"),
});

// Tabel `outlet_product_prices` DIHAPUS bersama modelnya (§4.6): harga kini datang
// sebagai isi price code (`schema/price-codes.ts`) dan outlet hanya menunjuknya.

export type OutletRow = typeof outlets.$inferSelect;
export type OutletInsert = typeof outlets.$inferInsert;
