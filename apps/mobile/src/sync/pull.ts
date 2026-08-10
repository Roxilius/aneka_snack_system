import { pullDeltaDeps } from "@/src/core/container";
import { pullDelta } from "@/src/core/usecases/pull-delta";
import type { PullDeltaResult } from "@/src/core/types";

/**
 * PULL AGREGAT (§15.1) — keputusan terkunci: satu round-trip `/sync/pull`, BUKAN
 * per-resource. Logic-nya (urutan upsert + invarian `syncedAt` ditulis PALING AKHIR)
 * ada di `core/usecases/pull-delta.ts` supaya bisa diuji tanpa SQLite/HTTP; file ini
 * tinggal merakit dependency lewat `core/container.ts`.
 */
export async function pullFromServer(): Promise<PullDeltaResult> {
  return pullDelta(pullDeltaDeps);
}
