import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/**
 * Kuitansi LAPANGAN (§8.5) — cache riwayat pembayaran, 24 Agu 2026.
 *
 * <b>Kenapa tabel ini ada.</b> Alasannya sama dengan `visit_balances`, tetapi taruhannya
 * lebih besar: yang hilang di sini adalah UANG. Tanpa cache, satu-satunya jejak sebuah
 * pembayaran di perangkat adalah payload entri antreannya — yang lenyap begitu entrinya
 * terkirim, sehingga sales yang kembali ke outlet itu besok tak melihat apa pun dan menagih
 * lagi tagihan yang sudah dibayar.
 *
 * <b>Sisi kembarannya: `invoices`.</b> Kuitansi memang tak pernah dibaca sendirian untuk
 * menghitung sisa tagihan — yang menjawab itu `invoices.outstanding_amount`, dan kedua tabel
 * disegarkan dari muatan sinkron yang sama. Tabel ini menjawab pertanyaan yang berbeda:
 * "uang itu diserahkan kapan, lewat apa, dan menutup tagihan yang mana".
 *
 * <b>Kuitansi `VOID` IKUT disimpan</b>, tidak disaring saat sinkron: perangkat harus bisa
 * BERHENTI mengaku sebuah tagihan sudah dibayar ketika kantor membatalkan penerimaannya.
 * Layar yang memutuskan cara memajangnya.
 *
 * `allocations` & `evidence_urls` disimpan sebagai JSON — pola yang sama dengan
 * `quotations.items` dan `invoices.items`: keduanya hanya dibaca bersama dokumennya, tak
 * pernah disaring sendiri.
 */
export const receipts = sqliteTable("receipts", {
  id: text("id").primaryKey(),
  /** Kosong pada kuitansi yang lahir offline — deret nomornya milik server. */
  docNo: text("doc_no").notNull(),
  /**
   * Kunjungan tempat uang diserahkan (J12); NULL bila ditagih lewat menu pembayaran di luar
   * kunjungan. Keduanya sah, dan layar riwayat kunjungan menyaring atasnya.
   */
  activityId: text("activity_id"),
  outletId: text("outlet_id"),
  tripId: text("trip_id"),
  totalAmount: integer("total_amount").notNull().default(0),
  cashAmount: integer("cash_amount").notNull().default(0),
  transferAmount: integer("transfer_amount").notNull().default(0),
  transferRef: text("transfer_ref"),
  notes: text("notes"),
  receivedAt: text("received_at"),
  createdTz: text("created_tz").notNull(),
  /** `ACTIVE` | `VOID`. */
  status: text("status").notNull().default("ACTIVE"),
  /** JSON `{ invoiceId, allocatedAmount }[]` — dikirim server, tak dihitung ulang di sini. */
  allocations: text("allocations"),
  /** JSON `string[]`. Berisi URI LOKAL selama fotonya belum terunggah (§17.3). */
  evidenceUrls: text("evidence_urls"),
  /**
   * `false` = kuitansi ini dicatat DI PERANGKAT dan belum sampai ke server. Id-nya dibuat
   * klien (J8), jadi baris optimistic dan versi servernya berbagi id yang sama — jawaban
   * server cukup menimpanya, tak ada yang perlu ditautkan.
   */
  synced: integer("synced", { mode: "boolean" }).notNull().default(true),
});

export type ReceiptRow = typeof receipts.$inferSelect;
export type ReceiptInsert = typeof receipts.$inferInsert;
