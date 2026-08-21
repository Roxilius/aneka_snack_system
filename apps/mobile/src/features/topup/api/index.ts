import { pageResponseSchema, topupRequestSchema } from "@anekasnack/contracts";
import { env } from "@/src/config/env";
import { outboxDao, topupRequestsDao } from "@/src/db/dao";
import { apiFetch } from "@/src/services/http/client";
import { qs } from "@/src/shared/lib/query-string";

/**
 * Baca-online permintaan top-up, dengan penulisan TEMBUS ke cache SQLite.
 *
 * Alasan dokumen lapangan dibaca per-endpoint (bukan lewat `/sync/pull`), alasan hasilnya
 * SELALU ditulis ke cache alih-alih disimpan di state layar, dan aturan klaster mock yang
 * berlaku bagi keenam jalur baca ini ditulis sekali di `src/sync/field.ts` — modul yang
 * memanggil semuanya.
 */

/**
 * `clientId` entri yang MASIH mengantre — dasar pembersihan baris optimistic.
 *
 * Entri yang sudah terkirim (atau gagal permanen) berarti barisnya boleh hilang, karena
 * versi server akan datang lewat pembacaan yang sama ini.
 */
const masihMengantre = (): string[] => outboxDao.listPending().map((entry) => entry.clientId);

/** `GET /topup-requests?tripId=` — permintaan yang diajukan sales sendiri. */
export async function refreshTopupRequests(tripId: string): Promise<void> {
  if (env.useMock) return;
  const page = await apiFetch(
    `/api/topup-requests${qs({ tripId, page: 0, size: 100 })}`,
    pageResponseSchema(topupRequestSchema),
  );
  topupRequestsDao.upsertMany(page.content);
  topupRequestsDao.prunePending(masihMengantre());
}
