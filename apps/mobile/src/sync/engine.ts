import { env } from "@/src/config/env";
import { pushOutboxDeps } from "@/src/core/container";
import { pushOutbox as pushOutboxUseCase } from "@/src/core/usecases/push-outbox";
import type { PushOutboxResult } from "@/src/core/types";
import { pullFromServer } from "./pull";

/**
 * Mesin sync (orkestrasi lintas-domain) — di lapisan app `src/sync/`, bukan di feature
 * (hindari import feature→feature). Aneka: PULL agregat (§15.1), PUSH per-endpoint +
 * X-Idempotency-Key dalam urutan dependency (§15.3).
 *
 * Logic push-nya sendiri ada di `core/usecases/push-outbox.ts` supaya bisa diuji tanpa
 * SQLite/HTTP; file ini tinggal menyediakan yang memang milik runtime: guard re-entrancy
 * dan perakitan dependency lewat `core/container.ts`.
 */

let pushing = false;
let pulling = false;

/**
 * Guard re-entrancy: netinfo dan tombol manual bisa memicu sync bersamaan.
 * Mengembalikan null bila siklus lain sedang berjalan.
 */
export async function pushOutbox(): Promise<PushOutboxResult | null> {
  if (pushing) return null;
  pushing = true;
  try {
    return await pushOutboxUseCase(pushOutboxDeps);
  } finally {
    pushing = false;
  }
}

/**
 * Guard yang sama berlaku untuk pull: dua siklus paralel membaca `since` yang sama lalu
 * menulis cache yang sama dua kali — pemborosan kuota di jaringan lapangan, dan urutan
 * penulisan `syncedAt` jadi tak tentu (invarian di `core/usecases/pull-delta.ts`).
 */
export async function pullDelta(): Promise<void> {
  // MOCK-ONLY: cache di-seed bootstrap, jadi pull inert. Hapus baris ini saat BE rilis.
  if (env.useMock) return;
  if (pulling) return;
  pulling = true;
  try {
    await pullFromServer();
  } finally {
    pulling = false;
  }
}

export async function runSync(): Promise<void> {
  await pushOutbox();
  await pullDelta();
}
