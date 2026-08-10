import { useEffect } from "react";
import { subscribeConnectivity } from "@/src/services/network";
import { outboxDao } from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import { runSync } from "./engine";

/** Jalankan sync saat konektivitas kembali online (pemicu netinfo). */
export function useAutoSync(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const unsub = subscribeConnectivity((online) => {
      if (online) void runSync();
    });
    return unsub;
  }, [enabled]);
}

/** Reaktif: jumlah mutasi yang belum terkirim. Screen → hook → DAO (bukan DB langsung). */
export function usePendingOutboxCount(): number {
  const { data } = useLiveQuery(outboxDao.pendingQuery());
  return data.length;
}
