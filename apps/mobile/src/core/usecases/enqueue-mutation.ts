import type { ClockPort, IdPort, OutboxPort } from "../ports";
import type { EnqueueMutationInput, OutboxEntry } from "../types";

export interface EnqueueMutationDeps {
  outbox: OutboxPort;
  clock: ClockPort;
  id: IdPort;
}

/**
 * Antrikan satu mutasi offline (API_CONTRACT §15.2).
 *
 * Di sinilah `idempotencyKey` LAHIR — sekali, saat mutasi dicatat, bukan saat
 * dikirim. Membuatnya di sisi push berarti setiap retry mengirim kunci baru dan
 * server kehilangan kemampuan mengenali duplikat; satu invoice bisa jadi dua.
 *
 * `clientId` juga UUID sisi klien supaya baris bisa dirujuk sebelum server
 * pernah melihatnya — syarat wajib alur offline-first.
 */
export function enqueueMutation(
  deps: EnqueueMutationDeps,
  input: EnqueueMutationInput,
): OutboxEntry {
  const { outbox, clock, id } = deps;
  const now = clock.now().toISOString();

  const entry: OutboxEntry = {
    clientId: id.uuid(),
    entity: input.entity,
    endpoint: input.endpoint,
    method: input.method,
    idempotencyKey: id.uuid(),
    payload: JSON.stringify(input.payload),
    status: "pending",
    attempts: 0,
    lastError: null,
    // Diisi HANYA oleh pemanggil yang memang membawa foto (§17.3). Tak diisi = tak ada
    // berkas yang perlu diunggah, dan mesin push melewatinya tanpa bertanya apa pun.
    photoTripId: input.photoTripId ?? null,
    createdAt: now,
    updatedAt: now,
  };

  outbox.enqueue(entry);
  return entry;
}
