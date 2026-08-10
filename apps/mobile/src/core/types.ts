import type { OutboxEntity } from "@anekasnack/contracts";

/**
 * Tipe domain milik lapisan `core/` — bebas framework (tanpa Drizzle, RN, HTTP).
 * Sengaja dipisah dari `db/schema` supaya usecase tidak terikat bentuk tabel.
 */

export type OutboxStatus = "pending" | "synced" | "needs_review";

export type MutationMethod = "POST" | "PUT" | "PATCH" | "DELETE";

/**
 * Satu mutasi offline yang menunggu dikirim.
 *
 * `idempotencyKey` dibuat SEKALI saat di-antrikan dan tidak pernah diganti —
 * itulah yang membuat retry aman (server mengenali kunci yang sama dan
 * mengembalikan respons tersimpan, API_CONTRACT §3).
 */
export interface OutboxEntry {
  clientId: string;
  entity: string;
  endpoint: string;
  method: string;
  idempotencyKey: string;
  /** Body request, sudah di-`JSON.stringify`. */
  payload: string;
  status: OutboxStatus;
  attempts: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Ringkasan hasil satu siklus push — dipakai UI dan diasersi oleh test. */
export interface PushOutboxResult {
  synced: number;
  retrying: number;
  needsReview: number;
}

/** Status sesi yang dilihat UI. */
export type SessionStatus = "idle" | "authenticated" | "unauthenticated";

export interface LoginCredentials {
  email: string;
  password: string;
}

/** Ringkasan satu siklus pull — dipakai UI dan diasersi oleh test. */
export interface PullDeltaResult {
  /** `syncedAt` baru dari server; menjadi `since` pada pull berikutnya. */
  syncedAt: string;
  products: number;
  outlets: number;
  invoices: number;
}

export interface EnqueueMutationInput {
  entity: OutboxEntity;
  endpoint: string;
  method: MutationMethod;
  /** Objek biasa — usecase yang meng-`stringify`, pemanggil tidak perlu tahu. */
  payload: unknown;
}
