import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/**
 * Outbox mutasi offline — di-push per-endpoint dengan X-Idempotency-Key (§15.2–15.3).
 * `entity` menentukan urutan push (§15.3). Retry pakai `idempotencyKey` sama.
 *
 * Skema ini adalah bentuk TABEL murni; penyempitan `status` ke vocabulary domain terjadi
 * di `db/mappers/outbox.mapper.ts` — sama seperti entity lain. Sebelumnya kolomnya
 * diketik dari `core/types` agar DAO bisa dipakai langsung sebagai port; jalur itu sudah
 * diganti adapter (`src/adapters/outbox.ts`), jadi db tak perlu lagi tahu soal core.
 */
export const outbox = sqliteTable("outbox", {
  clientId: text("client_id").primaryKey(),
  entity: text("entity").notNull(),
  endpoint: text("endpoint").notNull(),
  method: text("method").notNull(),
  idempotencyKey: text("idempotency_key").notNull(),
  payload: text("payload").notNull(), // JSON string
  status: text("status").notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
  /**
   * Trip tempat FOTO entri ini disimpan (§17.3) — device-local, tidak pernah dikirim ke
   * server. Ia keterangan tentang DI MANA berkasnya tersimpan, bukan bagian dokumennya:
   * sifatnya sama dengan `idempotency_key` di atas, yang juga tinggal di baris ini dan tak
   * pernah masuk body.
   *
   * Null untuk entri tanpa foto. Diisi layar saat mengantre — bukan dibaca saat push:
   * antrean di-push BELAKANGAN, dan sales yang menutup trip malam lalu sinkron besok pagi
   * akan mendapati seluruh fotonya menunjuk trip yang salah.
   */
  photoTripId: text("photo_trip_id"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export type OutboxRow = typeof outbox.$inferSelect;
export type OutboxInsert = typeof outbox.$inferInsert;
