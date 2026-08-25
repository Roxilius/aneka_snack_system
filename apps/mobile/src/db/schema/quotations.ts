import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/**
 * Stock in slip (§8.1) — cache untuk menu Balance stock.
 *
 * <b>Yang DITARIK dari server sengaja hanya yang belum di-balance.</b> Menu Balance stock
 * menanyakan satu hal: "apa yang masih tertinggal di toko ini?", dan slip yang sudah
 * ditutup tidak menjawabnya. Menarik seluruh riwayat berarti perangkat menumpuk dokumen
 * yang tak pernah dibaca sampai penyimpanannya habis di tengah trip.
 *
 * <b>Tetapi slip yang di-balance DI PERANGKAT INI tidak dibuang</b> (22 Agu 2026) — ia
 * ditandai `is_returned = true` (`quotationsDao.markReturned`). Sebelumnya barisnya dihapus,
 * dan yang ikut hilang adalah namanya: entri balance di layar riwayat kunjungan menyebut
 * slip yang ditutupnya, dan slip itu kerap berasal dari kunjungan bahkan trip SEBELUMNYA.
 * Tanpa barisnya, riwayat hanya bisa menulis "balance atas slip yang tidak diketahui" —
 * tepat pada dokumen yang paling perlu ditelusuri.
 *
 * <b>Lintas TRIP, bukan per trip.</b> Konsinyasi ditinggal di trip lalu dan diselesaikan
 * pada kunjungan berikutnya — lazimnya trip yang berbeda. Menyaringnya per trip akan
 * menyembunyikan persis dokumen yang dicari sales saat berdiri di depan rak.
 *
 * `items` disimpan sebagai kolom JSON, mengikuti preseden `invoices.items` dan dokumen
 * lapangan: server yang memiliki kebenarannya, mobile hanya menampilkan, dan tabel anak
 * hanya menambah join tanpa menambah satu pun jawaban.
 */
export const quotations = sqliteTable("quotations", {
  id: text("id").primaryKey(),
  docNo: text("doc_no").notNull(),
  activityId: text("activity_id"),
  outletId: text("outlet_id"),
  tripId: text("trip_id"),
  /** `PENDING` (konsinyasi) | `SUCCESS` (direct sale) | `VOID`. */
  status: text("status").notNull(),
  /**
   * `false` untuk slip yang masih terbuka — itulah yang disaring `openQuery()` dan yang
   * memunculkan menu Balance stock. Menjadi `true` setelah di-balance, dan barisnya SENGAJA
   * bertahan sesudah itu; lihat catatan di atas.
   */
  isReturned: integer("is_returned", { mode: "boolean" }).notNull().default(false),
  subtotal: integer("subtotal").notNull().default(0),
  notes: text("notes"),
  createdAt: text("created_at"),
  /** JSON string `QuotationItem[]`; NULL bila slipnya tanpa baris (tak semestinya terjadi). */
  items: text("items"),
  /**
   * JSON `string[]` — foto bukti barang yang diserahkan (24 Agu 2026), OPSIONAL.
   *
   * Berisi URI LOKAL selama fotonya belum terunggah (§17.3); mesin sinkron menukarnya dengan
   * URL hasil presign sebelum slipnya dikirim.
   */
  photoUrls: text("photo_urls"),
  createdTz: text("created_tz").notNull(),
  /**
   * `false` = slip ini dicatat DI PERANGKAT dan belum sampai ke server. Id-nya dibuat
   * klien (§3.1a), jadi baris optimistic dan versi servernya berbagi id yang sama dan tak
   * ada yang perlu ditautkan — jawaban server cukup menimpanya.
   */
  synced: integer("synced", { mode: "boolean" }).notNull().default(true),
});

export type QuotationRow = typeof quotations.$inferSelect;
export type QuotationInsert = typeof quotations.$inferInsert;
