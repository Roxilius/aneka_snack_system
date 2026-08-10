import { z } from "zod";
import { PermanentDispatchError } from "@/src/core/errors";
import type { SyncTransportPort } from "@/src/core/ports";
import type { MutationMethod } from "@/src/core/types";
import { apiFetch } from "@/src/services/http/client";

/**
 * Transport nyata: kirim mutasi ke endpoint aslinya. Generic — endpoint, method,
 * dan payload semuanya tersimpan di entri outbox, jadi satu implementasi melayani
 * seluruh domain. `X-Idempotency-Key` diteruskan apa adanya (§15.3).
 */
export const httpTransport: SyncTransportPort = {
  dispatch: async (entry) => {
    // Payload rusak (app terbunuh saat menulis, baris cache cacat) melempar SyntaxError
    // yang tak bisa dibedakan dari gangguan jaringan — dulu entri seperti ini dicoba 5×
    // sia-sia. Ditandai permanen supaya langsung terlihat sebagai butuh-tinjauan.
    let body: unknown;
    try {
      body = JSON.parse(entry.payload);
    } catch (cause) {
      throw new PermanentDispatchError(
        `Payload outbox ${entry.clientId} (${entry.entity}) tidak bisa dibaca — mengulang tidak akan menolong.`,
        { cause },
      );
    }

    await apiFetch(entry.endpoint, z.unknown(), {
      method: entry.method as MutationMethod,
      body,
      idempotencyKey: entry.idempotencyKey,
    });
  },
};

/**
 * MOCK-ONLY — tanpa server, mutasi dianggap diterima sehingga entri melewati
 * jalur data yang SAMA dengan mode BE (usecase tetap yang menandai `synced`).
 *
 * Dulu ini `if (env.useMock)` di dalam loop push; sebagai adapter, menghapusnya
 * saat BE rilis cukup mengganti satu baris di `core/container.ts` — tidak ada
 * bedah di tengah logic. Lihat docs/FE-MOCK-CHECKLIST.md.
 */
export const mockTransport: SyncTransportPort = {
  dispatch: async () => {
    /* no-op: langsung dianggap sukses */
  },
};
