import { syncPullSchema } from "@anekasnack/contracts";
import type { SyncPullTransportPort } from "@/src/core/ports";
import { apiFetch } from "@/src/services/http/client";

/**
 * Transport pull agregat (§15.1). Respons divalidasi PENUH oleh `syncPullSchema`
 * di boundary — mode mock dan mode real karena itu tidak bisa saling menyimpang.
 */
export const syncPullTransport: SyncPullTransportPort = {
  fetchDelta: (since) => {
    const query = since ? `?since=${encodeURIComponent(since)}` : "";
    return apiFetch(`/api/sync/pull${query}`, syncPullSchema);
  },
};
