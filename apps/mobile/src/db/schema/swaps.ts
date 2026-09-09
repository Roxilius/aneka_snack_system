import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/**
 * Tukar barang (§11.5) — cache riwayat penukaran, 29 Agu 2026.
 *
 * <b>Kenapa tabel ini ada</b> padahal swap tak menggeser satu rupiah pun. Alasannya sama
 * dengan `receipts` dan `visit_balances`, hanya yang dipertaruhkan berbeda: bukan uang,
 * melainkan BUKTI. Tanpa cache, satu-satunya jejak sebuah penukaran di perangkat adalah
 * payload entri antreannya — yang lenyap begitu entrinya terkirim. Pemilik toko yang bertanya
 * "yang rusak minggu lalu jadi diganti tidak" lalu tak bisa dijawab dari layar mana pun, dan
 * fotonya — satu-satunya bukti bahwa barang itu memang ada — ikut hilang bersamanya.
 *
 * <b>Tanpa kolom nomor dokumen dan tanpa kolom keadaan.</b> Swap tak masuk deret nomor mana
 * pun (§10.B) — yang menamainya di layar adalah slip asalnya, karena itu `quotation_doc_no`
 * ikut disalin — dan ia TUNTAS SEKETIKA: barangnya sudah dibayar, jadi begitu ditukar ia milik
 * outlet. Kolom keadaan yang selalu bernilai sama akan membuat pembaca berikutnya mengira ada
 * penukaran menggantung yang sebenarnya tak pernah ada.
 *
 * `items` & `photo_urls` disimpan sebagai JSON — pola yang sama dengan `quotations.items` dan
 * `receipts.allocations`: keduanya hanya dibaca bersama dokumennya, tak pernah disaring
 * sendiri.
 */
export const swaps = sqliteTable("swaps", {
  id: text("id").primaryKey(),
  /** Slip asal barangnya — boleh slip yang sudah ditutup, dan itu yang paling lazim. */
  quotationId: text("quotation_id").notNull(),
  /** Nomor slip asal; NULL bila slipnya sudah tak ada di server. */
  quotationDocNo: text("quotation_doc_no"),
  activityId: text("activity_id"),
  outletId: text("outlet_id"),
  tripId: text("trip_id"),
  notes: text("notes"),
  createdAt: text("created_at"),
  createdTz: text("created_tz").notNull(),
  /** JSON `{ productId, qty, returnedCondition }[]`. */
  items: text("items"),
  /** JSON `string[]`. Berisi URI LOKAL selama fotonya belum terunggah (§17.3). */
  photoUrls: text("photo_urls"),
  /**
   * `false` = penukaran ini dicatat DI PERANGKAT dan belum sampai ke server. Id-nya dibuat
   * klien (J8), jadi baris optimistic dan versi servernya berbagi id yang sama — jawaban
   * server cukup menimpanya, tak ada yang perlu ditautkan.
   */
  synced: integer("synced", { mode: "boolean" }).notNull().default(true),
});

export type SwapRow = typeof swaps.$inferSelect;
export type SwapInsert = typeof swaps.$inferInsert;
