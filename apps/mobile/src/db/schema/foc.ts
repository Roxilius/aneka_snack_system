import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/**
 * Barang gratis / FOC (§10.A) — cache riwayat pemberian, 24 Agu 2026.
 *
 * <b>Kenapa tabel ini ada</b> padahal FOC tak bernilai uang bagi siapa pun. Alasannya sama
 * dengan `receipts` dan `visit_balances`: tanpa cache, satu-satunya jejak sebuah pemberian di
 * perangkat adalah payload entri antreannya — yang lenyap begitu entrinya terkirim. Yang
 * hilang bukan angka melainkan JAWABAN: pemilik toko yang bertanya "contoh yang kemarin itu
 * berapa" tak bisa dijawab dari layar mana pun, dan pemberian kedua atas hal yang sama tak
 * punya penahan.
 *
 * <b>Nilai rupiahnya DISIMPAN tapi TIDAK dipajang layar</b> (keputusan pemilik proyek).
 * `total_value` adalah angka INFORMASI, bukan pendapatan (§8.4b, §14.1); ia disimpan supaya
 * pembaca berikutnya tidak menghitungnya ulang dari harga katalog HARI INI — harga dasar
 * berubah, sedangkan dokumen yang sudah terbit tidak.
 *
 * `items` & `photo_urls` disimpan sebagai JSON — pola yang sama dengan `quotations.items` dan
 * `receipts.allocations`: keduanya hanya dibaca bersama dokumennya, tak pernah disaring
 * sendiri.
 */
export const focTransactions = sqliteTable("foc_transactions", {
  id: text("id").primaryKey(),
  /** Kosong pada FOC yang lahir offline — deret nomornya milik server. */
  docNo: text("doc_no").notNull(),
  /**
   * Kunjungan tempat barang diserahkan; NULL selama kunjungan walk-in implisit belum ada
   * (Tahap 5). Layar riwayat kunjungan menyaring atasnya.
   */
  activityId: text("activity_id"),
  /** NULL pada FOC walk-in — di server dipaksa CHECK `foc_walk_in_or_outlet`. */
  outletId: text("outlet_id"),
  tripId: text("trip_id"),
  isWalkIn: integer("is_walk_in", { mode: "boolean" }).notNull().default(false),
  /** `SAMPLE` | `PROMO` | `BONUS` | `COMPLAINT_COMPENSATION` | `OTHER`. */
  reason: text("reason").notNull(),
  totalValue: integer("total_value").notNull().default(0),
  notes: text("notes"),
  givenAt: text("given_at"),
  createdTz: text("created_tz").notNull(),
  /** JSON string `FocItem[]`. */
  items: text("items"),
  /** JSON `string[]`. Berisi URI LOKAL selama fotonya belum terunggah (§17.3). */
  photoUrls: text("photo_urls"),
  /**
   * `false` = pemberian ini dicatat DI PERANGKAT dan belum sampai ke server. Id-nya dibuat
   * klien (J8), jadi baris optimistic dan versi servernya berbagi id yang sama — jawaban
   * server cukup menimpanya, tak ada yang perlu ditautkan.
   */
  synced: integer("synced", { mode: "boolean" }).notNull().default(true),
});

export type FocTransactionRow = typeof focTransactions.$inferSelect;
export type FocTransactionInsert = typeof focTransactions.$inferInsert;
