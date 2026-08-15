import { env } from "@/src/config/env";
import { cryptoId, systemClock } from "@/src/adapters/system";
import { fieldDocsCache, tripContext } from "@/src/adapters/field-docs";
import { httpTransport, mockTransport } from "@/src/adapters/http-transport";
import { outboxAdapter } from "@/src/adapters/outbox";
import { syncCache } from "@/src/adapters/sync-cache";
import { syncPullTransport } from "@/src/adapters/sync-pull-transport";
import type { PushOutboxDeps } from "./usecases/push-outbox";
import type { EnqueueMutationDeps } from "./usecases/enqueue-mutation";
import type { PullDeltaDeps } from "./usecases/pull-delta";
import type { RecordExpenseDeps } from "./usecases/record-expense";

/**
 * Composition root — SATU-SATUNYA tempat yang tahu implementasi konkret di balik
 * port. Usecase sendiri tetap buta terhadap SQLite, HTTP, dan `env`.
 *
 * Mengganti backing store (mis. SQLite → op-sqlite) atau melepas mode mock =
 * mengganti isian di file ini, bukan menyunting logic usecase.
 */

export const pushOutboxDeps: PushOutboxDeps = {
  outbox: outboxAdapter,
  // MOCK-ONLY: satu-satunya percabangan mock yang tersisa di jalur push.
  transport: env.useMock ? mockTransport : httpTransport,
  clock: systemClock,
};

export const pullDeltaDeps: PullDeltaDeps = {
  transport: syncPullTransport,
  cache: syncCache,
};

export const enqueueMutationDeps: EnqueueMutationDeps = {
  outbox: outboxAdapter,
  clock: systemClock,
  id: cryptoId,
};

/**
 * Mutasi lapangan sales (§6.2–6.4, §12).
 *
 * SATU objek untuk keempat usecase — biaya, titip, ambil titip, ambil cargo — karena
 * keempatnya memang membutuhkan rakitan yang sama persis, dan empat konstanta identik
 * hanya menambah tempat yang bisa menyimpang saat port-nya bertambah.
 *
 * Tak ada percabangan `env.useMock` di sini: mode mock ditangani di lapisan yang TEPAT —
 * `transport` pada `pushOutboxDeps` (mutasi dianggap terkirim) dan short-circuit pada
 * jalur baca `features/trip/api`. Menambahkannya di sini akan membuat mode mock melewati
 * jalur data yang berbeda dari mode nyata, dan justru itu yang membuat mock kehilangan
 * artinya sebagai pembuktian.
 */
export const fieldMutationDeps: RecordExpenseDeps = {
  outbox: outboxAdapter,
  cache: fieldDocsCache,
  trip: tripContext,
  clock: systemClock,
  id: cryptoId,
};
