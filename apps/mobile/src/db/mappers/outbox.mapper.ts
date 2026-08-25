import type { OutboxEntry, OutboxStatus } from "@/src/core/types";
import type { OutboxInsert, OutboxRow } from "../schema/outbox";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk entri outbox.
 *
 * Sebelumnya tidak ada: `outboxDao` disuntikkan LANGSUNG sebagai `OutboxPort` dan cocok
 * hanya karena `OutboxRow` kebetulan sebentuk `OutboxEntry`. Kebetulan itu berbahaya —
 * menambah satu kolom device-local saja diam-diam mengubah arti port yang dipakai usecase
 * push/enqueue, padahal justru di situ letak jaminan idempotensi.
 *
 * Domainnya `OutboxEntry` milik `core/types` (bukan `@anekasnack/types`): entri outbox
 * memang konsep klien, tak pernah ada di DTO backend. File ini MURNI — hanya impor tipe.
 */

export function outboxToDomain(row: OutboxRow): OutboxEntry {
  return {
    clientId: row.clientId,
    entity: row.entity,
    endpoint: row.endpoint,
    method: row.method,
    idempotencyKey: row.idempotencyKey,
    payload: row.payload,
    // Kolom `text` polos; vocabulary-nya dijaga di sisi tulis (usecase enqueue/push).
    status: row.status as OutboxStatus,
    attempts: row.attempts,
    lastError: row.lastError,
    photoTripId: row.photoTripId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function outboxToDomainList(rows: OutboxRow[]): OutboxEntry[] {
  return rows.map(outboxToDomain);
}

export function outboxToRow(entry: OutboxEntry): OutboxInsert {
  return {
    clientId: entry.clientId,
    entity: entry.entity,
    endpoint: entry.endpoint,
    method: entry.method,
    idempotencyKey: entry.idempotencyKey,
    payload: entry.payload,
    status: entry.status,
    attempts: entry.attempts,
    lastError: entry.lastError,
    photoTripId: entry.photoTripId,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  };
}
