import { sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Provinsi yang dibawa `/sync/pull` — pilihan WAJIB pada form outlet baru (UC-S-05).
 *
 * Tabelnya ada di perangkat justru karena formnya dipakai di daerah tanpa jaringan:
 * `province_id` NOT NULL di sini maupun di backend, jadi daftar yang hanya bisa diambil
 * saat online membuat satu-satunya isian yang tak bisa ditebak sales menjadi isian yang
 * mengunci seluruh formnya.
 *
 * Kode wilayah BPS TIDAK ikut — tak satu pun layar mobile membacanya, dan muatan sinkron
 * memang tidak mengirimnya (`SyncProvince`).
 *
 * TANPA kolom `synced`: isinya seluruhnya milik server dan tak pernah lahir di perangkat,
 * berbeda dari `outlets` yang memang punya baris lokal.
 */
export const provinces = sqliteTable("provinces", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
});

export type ProvinceRow = typeof provinces.$inferSelect;
export type ProvinceInsert = typeof provinces.$inferInsert;
