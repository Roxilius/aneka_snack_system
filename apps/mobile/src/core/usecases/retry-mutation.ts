import type { ClockPort, OutboxPort } from "../ports";
import type { OutboxEntry } from "../types";
import { FieldMutationError } from "./record-expense";

/**
 * Kembalikan satu entri ke antrean aktif — jatah percobaannya diisi ulang.
 *
 * Yang diperbaikinya nyata: `pushOutbox` memarkir entri sebagai `needs_review` setelah
 * `MAX_ATTEMPTS`, dan lima kegagalan berturut-turut di daerah tanpa sinyal adalah keadaan
 * yang DIRANCANG untuk terjadi — bukan bukti bahwa entrinya cacat. Tanpa jalan ini,
 * catatan yang sebenarnya sah tertahan selamanya hanya karena sinyalnya buruk sepanjang
 * satu ruas jalan.
 *
 * **`idempotencyKey` TIDAK diganti**, dan itu justru inti pengamannya. Kunci yang sama
 * adalah cara server mengenali bahwa ini percobaan ulang atas mutasi yang SAMA
 * (`core/types.ts`), sehingga entri yang ternyata sudah diterima — lalu gagal di jalan
 * pulang, sehingga perangkat tak pernah tahu — tidak melahirkan dokumen kedua. Kunci baru
 * membuang jaminan itu tepat pada satu-satunya jalur yang paling mungkin memakainya.
 *
 * Cache idempotency backend hanya menyimpan respons 2xx, jadi percobaan yang GAGAL tak
 * meninggalkan jejak apa pun yang bisa menelan kiriman berikutnya.
 *
 * `lastError` dinolkan bersama `attempts`: keterangan galat lama yang bertahan di samping
 * entri yang sudah antre lagi terbaca seperti entri itu baru saja gagal.
 */

export interface RetryMutationDeps {
  outbox: OutboxPort;
  clock: ClockPort;
}

export function retryMutation(deps: RetryMutationDeps, clientId: string): OutboxEntry {
  const { outbox, clock } = deps;

  const entry = outbox.find(clientId);
  if (!entry) {
    throw new FieldMutationError("Entri ini sudah tidak ada di antrean — mungkin baru terkirim.");
  }
  if (entry.status === "synced") {
    throw new FieldMutationError("Mutasi ini sudah terkirim; tidak ada yang perlu dicoba lagi.");
  }

  const diulang: OutboxEntry = {
    ...entry,
    status: "pending",
    attempts: 0,
    lastError: null,
    updatedAt: clock.now().toISOString(),
  };
  outbox.update(diulang);
  return diulang;
}
