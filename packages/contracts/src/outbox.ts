/**
 * Skema outbox mobile — amplop mutasi tertunda yang di-push per-endpoint dengan
 * `X-Idempotency-Key` (urutan §15.3). Divalidasi sebelum enqueue & sebelum push.
 */
import { z } from "zod";
import { uuidSchema } from "./common";

/** Tipe entity outbox, urut dependency push (§15.3). */
export const outboxEntitySchema = z.enum([
  "OUTLET",
  "ACTIVITY",
  "QUOTATION",
  "RECEIPT",
  "REFUND",
  "EXPENSE",
  "ACTIVITY_PHOTO",
  "CHECKOUT",
]);
export type OutboxEntity = z.infer<typeof outboxEntitySchema>;

export const outboxItemSchema = z.object({
  clientId: uuidSchema,
  entity: outboxEntitySchema,
  endpoint: z.string().min(1),
  method: z.enum(["POST", "PUT", "PATCH", "DELETE"]),
  idempotencyKey: uuidSchema,
  payload: z.unknown(),
  createdAt: z.string(),
  syncedAt: z.string().nullish(),
  attemptCount: z.number().int().nonnegative().default(0),
  lastError: z.string().nullish(),
});
export type OutboxItem = z.infer<typeof outboxItemSchema>;

/** Urutan push berdasar entity (§15.3). */
export const OUTBOX_PUSH_ORDER: OutboxEntity[] = [
  "OUTLET",
  "ACTIVITY",
  "QUOTATION",
  "RECEIPT",
  "REFUND",
  "EXPENSE",
  "ACTIVITY_PHOTO",
  "CHECKOUT",
];
