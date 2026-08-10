import { OUTBOX_PUSH_ORDER, type OutboxEntity } from "@anekasnack/contracts";
import { PermanentDispatchError } from "../errors";
import type { ClockPort, OutboxPort, SyncTransportPort } from "../ports";
import type { OutboxEntry, PushOutboxResult } from "../types";

/** Batas percobaan sebelum entri diparkir untuk ditinjau manual. */
export const MAX_ATTEMPTS = 5;

export interface PushOutboxDeps {
  outbox: OutboxPort;
  transport: SyncTransportPort;
  clock: ClockPort;
}

/**
 * Urutkan entri pending sesuai dependency antar-entity (API_CONTRACT §15.3),
 * lalu `createdAt` agar urutan kejadian di lapangan terjaga. Entity tak dikenal
 * ditaruh paling belakang — bukan dibuang, supaya tidak ada mutasi hilang diam-diam.
 */
function orderPending(rows: OutboxEntry[]): OutboxEntry[] {
  const rank = (e: string) => {
    const i = OUTBOX_PUSH_ORDER.indexOf(e as OutboxEntity);
    return i < 0 ? OUTBOX_PUSH_ORDER.length : i;
  };
  return rows
    .filter((r) => r.status === "pending")
    .sort((a, b) => rank(a.entity) - rank(b.entity) || a.createdAt.localeCompare(b.createdAt));
}

/**
 * PUSH outbox (API_CONTRACT §15.3) — per-endpoint, berurut dependency, setiap
 * entri membawa `X-Idempotency-Key` miliknya sendiri.
 *
 * Kegagalan satu entri TIDAK menghentikan sisanya: entri yang gagal dinaikkan
 * `attempts`-nya dan dicoba lagi pada siklus berikutnya, sampai `MAX_ATTEMPTS`
 * lalu diparkir sebagai `needs_review`. Kunci idempotensi tidak pernah diganti,
 * jadi retry atas mutasi yang sebenarnya sudah diterima server tidak menggandakan apa pun.
 *
 * Pengecualian: `PermanentDispatchError` langsung diparkir tanpa menghabiskan sisa
 * percobaan — mengulang sesuatu yang mustahil berhasil hanya menunda entri di belakangnya.
 */
export async function pushOutbox(deps: PushOutboxDeps): Promise<PushOutboxResult> {
  const { outbox, transport, clock } = deps;
  const result: PushOutboxResult = { synced: 0, retrying: 0, needsReview: 0 };

  for (const entry of orderPending(outbox.listAll())) {
    const updatedAt = clock.now().toISOString();
    try {
      await transport.dispatch(entry);
      outbox.update({ ...entry, status: "synced", lastError: null, updatedAt });
      result.synced += 1;
    } catch (err) {
      const attempts = entry.attempts + 1;
      const permanent = err instanceof PermanentDispatchError;
      const exhausted = permanent || attempts >= MAX_ATTEMPTS;
      outbox.update({
        ...entry,
        status: exhausted ? "needs_review" : "pending",
        attempts,
        lastError: err instanceof Error ? err.message : String(err),
        updatedAt,
      });
      if (exhausted) result.needsReview += 1;
      else result.retrying += 1;
    }
  }

  return result;
}
