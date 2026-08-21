import { sqliteTable, text, real } from "drizzle-orm/sqlite-core";

/**
 * Kunjungan lapangan (§7) — cache BACA saja.
 *
 * Ia sumber penanda "sudah dikunjungi" di Rencana kunjungan. Di-cache supaya penandanya
 * tetap ada saat sinyal hilang: sales membuka daftar rutenya justru di jalan, dan daftar
 * yang kehilangan seluruh tandanya begitu jaringan putus akan membuatnya mendatangi
 * ulang outlet yang baru saja selesai.
 *
 * **Tak ada kolom `synced` maupun `client_id`, dan itu bukan kelalaian.** Keduanya ada di
 * tabel dokumen lapangan untuk menjawab "baris ini lahir di perangkat dan belum
 * terkirim?" — pertanyaan yang di sini belum bisa muncul: `POST /activities` dan
 * `/checkout` belum ada di backend (TECH_DEBT T-2), jadi tak satu pun baris di tabel ini
 * bisa berasal dari selain server. Menyediakan penanda yang selamanya bernilai `true`
 * mengiklankan jalur tulis yang tidak ada. Saat pencatatan kunjungan kelak mendarat,
 * kedua kolom itu ditambahkan bersama jalur tulisnya — beserta `prunePending`-nya.
 *
 * `photos` disimpan sebagai kolom JSON, mengikuti preseden `invoices.items` dan dokumen
 * lapangan: server yang memiliki kebenarannya, mobile hanya menampilkan, dan tabel anak
 * hanya menambah join tanpa menambah satu pun jawaban.
 */
export const activities = sqliteTable("activities", {
  id: text("id").primaryKey(),
  tripId: text("trip_id").notNull(),
  /** `OUTLET_VISIT` | `WALK_IN`. Walk-in ikut tersimpan — lihat catatan di DAO. */
  kind: text("kind").notNull(),
  /**
   * `NORMAL` | `CLOSED`. **Bukan bagian dari `status`**, dan pemisahan itu yang membuat
   * penanda di layar bisa membedakan "sudah dilayani" dari "didatangi tapi tutup":
   * outlet tutup adalah kunjungan yang SAH, jadi ia `COMPLETED` juga.
   */
  serviceType: text("service_type").notNull(),
  /** NULL bila `kind = WALK_IN` — pembeli perorangan di depan van tak punya outlet. */
  outletId: text("outlet_id"),
  outletName: text("outlet_name"),
  salesUserId: text("sales_user_id").notNull(),
  salesUserName: text("sales_user_name"),
  status: text("status").notNull(),
  checkInAt: text("check_in_at").notNull(),
  /** Koordinat saat check-in — PECAHAN, jadi `real` (bukan `integer` seperti Rupiah). */
  checkInLat: real("check_in_lat"),
  checkInLng: real("check_in_lng"),
  completedAt: text("completed_at"),
  canceledAt: text("canceled_at"),
  cancelReason: text("cancel_reason"),
  notes: text("notes"),
  /** JSON string `ActivityPhoto[]`; NULL bila kunjungan tanpa foto. */
  photos: text("photos"),
  createdTz: text("created_tz").notNull(),
});

export type ActivityRow = typeof activities.$inferSelect;
export type ActivityInsert = typeof activities.$inferInsert;
