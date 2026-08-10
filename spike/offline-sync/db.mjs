/**
 * SPIKE R-12 — skema antrean offline `pending_sync` (FR-OFFLINE-02).
 *
 * Lapis A memakai driver better-sqlite3 (Node). Pada aplikasi React Native
 * driver diganti op-sqlite; skema & query Drizzle TIDAK berubah — hanya
 * baris pembuatan koneksi.
 */
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { sqliteTable, integer, text } from 'drizzle-orm/sqlite-core';

export const pendingSync = sqliteTable('pending_sync', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  entityType: text('entity_type').notNull(), // 'quotation' | 'receipt' | 'expense' | ...
  endpoint: text('endpoint').notNull(), // path API tujuan
  payloadJson: text('payload_json').notNull(),
  status: text('status').notNull().default('PENDING'), // PENDING/SYNCING/SYNCED/FAILED
  retryCount: integer('retry_count').notNull().default(0),
  remoteId: text('remote_id'),
  remoteDocNo: text('remote_doc_no'),
  errorMessage: text('error_message'),
  createdAt: integer('created_at').notNull(), // epoch ms
  syncedAt: integer('synced_at'),
});

/** Buka DB in-memory + buat tabel. */
export function openDb() {
  const sqlite = new Database(':memory:');
  sqlite.exec(`
    CREATE TABLE pending_sync (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      idempotency_key TEXT NOT NULL UNIQUE,
      entity_type     TEXT NOT NULL,
      endpoint        TEXT NOT NULL,
      payload_json    TEXT NOT NULL,
      status          TEXT NOT NULL DEFAULT 'PENDING',
      retry_count     INTEGER NOT NULL DEFAULT 0,
      remote_id       TEXT,
      remote_doc_no   TEXT,
      error_message   TEXT,
      created_at      INTEGER NOT NULL,
      synced_at       INTEGER
    );
  `);
  return drizzle(sqlite);
}
