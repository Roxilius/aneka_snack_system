import { sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Cache respons `GET /dashboard/sales` — SATU baris, selalu (UC-S-04 Alt-A).
 *
 * Bentuknya sengaja berbeda dari tabel cache lain di repo ini: bukan kolom-per-field,
 * melainkan `payload` JSON utuh.
 *
 * 1. **Isinya bukan entitas, melainkan JAWABAN atas sebuah pertanyaan.** Tidak ada baris
 *    yang bisa di-upsert per id, tidak ada yang menulisnya selain satu endpoint, dan tak
 *    satu pun angkanya dipakai di luar layar ini. Kolom-per-field akan menuntut migrasi
 *    tabel setiap kali dashboard menambah satu kartu — untuk data yang umur gunanya
 *    beberapa detik.
 * 2. **Kuncinya konstanta, bukan periode.** Kolomnya dulu bernama `period` dan memuat
 *    tiga baris berdampingan (`today`/`trip`/`month`) supaya sales yang berganti periode
 *    saat sinyal mati tetap melihat angka periode ITU. Pemilih periode sudah dihapus
 *    (19 Agu 2026 — dashboard ini potret trip berjalan, bukan laporan periode), jadi
 *    tiga baris itu tak lagi punya arti: yang tersisa hanyalah satu jawaban. Kolomnya
 *    dinamai `key` alih-alih dibiarkan bernama `period` supaya tak ada yang mengira
 *    periodenya masih hidup di suatu tempat.
 *
 * `fetched_at` adalah waktu PERANGKAT saat respons diterima — dasar keterangan
 * "Data per <jam> · belum tersinkron". Ia bukan waktu dokumen, jadi ditampilkan WIB
 * tanpa label (lihat `@anekasnack/format`).
 */
export const dashboardCache = sqliteTable("dashboard_cache", {
  key: text("key").primaryKey(),
  /** Respons utuh `SalesDashboard` sebagai JSON. Divalidasi ulang saat DIBACA. */
  payload: text("payload").notNull(),
  fetchedAt: text("fetched_at").notNull(),
});

export type DashboardCacheRow = typeof dashboardCache.$inferSelect;
export type DashboardCacheInsert = typeof dashboardCache.$inferInsert;
