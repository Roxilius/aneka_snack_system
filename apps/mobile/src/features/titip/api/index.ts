import { pageResponseSchema, stockTitipSchema } from "@anekasnack/contracts";
import { env } from "@/src/config/env";
import { outboxDao, stockTitipsDao } from "@/src/db/dao";
import { apiFetch } from "@/src/services/http/client";
import { qs } from "@/src/shared/lib/query-string";

/**
 * Baca-online dokumen titip, dengan penulisan TEMBUS ke cache SQLite.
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

/**
 * `GET /stock/titips?status=OPEN` — SENGAJA tanpa `tripId`.
 *
 * Titipan yang belum diambil bertahan MELEWATI penutupan trip (UC-O-17 Alt-A), jadi
 * menyaringnya per trip akan menyembunyikan barang perusahaan yang masih berada di tempat
 * orang lain — persis yang paling perlu diingat sales saat melewati loket yang sama.
 */
export async function refreshTitips(): Promise<void> {
  if (env.useMock) return;
  const page = await apiFetch(
    `/api/stock/titips${qs({ status: "OPEN", page: 0, size: 100 })}`,
    pageResponseSchema(stockTitipSchema),
  );
  stockTitipsDao.upsertMany(page.content);
  stockTitipsDao.prunePending(masihMengantre());
}
