import { env } from "@/src/config/env";
import { cryptoId, systemClock } from "@/src/adapters/system";
import { httpTransport, mockTransport } from "@/src/adapters/http-transport";
import { outboxAdapter } from "@/src/adapters/outbox";
import { syncCache } from "@/src/adapters/sync-cache";
import { syncPullTransport } from "@/src/adapters/sync-pull-transport";
import type { PushOutboxDeps } from "./usecases/push-outbox";
import type { EnqueueMutationDeps } from "./usecases/enqueue-mutation";
import type { PullDeltaDeps } from "./usecases/pull-delta";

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
