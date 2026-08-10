import { env } from "@/src/config/env";
import { isOnline } from "@/src/services/network";
import { runSync } from "@/src/sync/engine";
import { outboxDao } from "@/src/db/dao";

/**
 * Reconcile saat app start (setelah migrasi + restore sesi): bila ONLINE & bukan mock,
 * jalankan sync (push outbox tertunda + pull agregat) sekali agar cache & antrian selaras
 * dengan server. Best-effort — kegagalan jaringan diabaikan (dicoba lagi via netinfo).
 */
export async function reconcileOnStart(): Promise<void> {
  if (env.useMock) return;
  try {
    if (await isOnline()) {
      await runSync();
    }
  } catch {
    /* abaikan — auto-sync (netinfo) akan mencoba lagi saat online */
  }
}

/** Jumlah mutasi belum tersinkron (untuk badge/indikator). */
export function pendingSyncCount(): number {
  return outboxDao.countPending();
}
