import { activitySchema, pageResponseSchema } from "@anekasnack/contracts";
import { activitiesDao } from "@/src/db/dao";
import { apiFetch } from "@/src/services/http/client";
import { qs } from "@/src/shared/lib/query-string";

/**
 * Baca-online catatan kunjungan, dengan penulisan TEMBUS ke cache SQLite.
 *
 * Alasan dokumen lapangan dibaca per-endpoint (bukan lewat `/sync/pull`), alasan hasilnya
 * SELALU ditulis ke cache alih-alih disimpan di state layar, dan aturan klaster mock yang
 * berlaku bagi keenam jalur baca ini ditulis sekali di `src/sync/field.ts` — modul yang
 * memanggil semuanya.
 */

/**
 * `GET /activities?tripId=` (§7.5, izin `activity:read` yang memang dipegang sales) —
 * sumber penanda "sudah dikunjungi" di Rencana kunjungan.
 *
 * **Dibaca per-endpoint, BUKAN lewat `/sync/pull`.** Itu mengikuti preseden keempat
 * dokumen lapangan lainnya: kontrak pull baru saja mendarat dan melebarkannya berarti
 * mengubah satu payload yang dipakai seluruh sinkron demi satu layar — sedangkan endpoint
 * ini sudah ada, sudah berizin benar, dan jawabannya hanya dibutuhkan saat trip berjalan.
 *
 * **TANPA blok `if (env.useMock)`** — pekerjaan yang dimulai setelah 13 Agu 2026 memakai
 * jalur HTTP-nya langsung (CLAUDE.md). Dalam mode mock fungsi ini tak pernah dipanggil:
 * orkestrator penyegaran sudah berhenti lebih dulu.
 *
 * Ukuran halaman 200, lebih besar dari daftar dokumen lain: satu outlet boleh punya
 * beberapa kunjungan dalam satu trip (tutup saat pergi, buka saat pulang), jadi cacahnya
 * bukan sebanyak outlet melainkan sebanyak kejadian. Halaman yang terpotong akan
 * menghilangkan penanda pada outlet yang justru paling banyak didatangi.
 */
export async function refreshActivities(tripId: string): Promise<void> {
  const page = await apiFetch(
    `/api/activities${qs({ tripId, page: 0, size: 200 })}`,
    pageResponseSchema(activitySchema),
  );
  activitiesDao.replaceForTrip(tripId, page.content);
  /*
   * Ditandai SESUDAH jawaban benar-benar diterima, dan juga saat jawabannya kosong — itulah
   * satu-satunya cara layar bisa membedakan "trip ini memang belum punya kunjungan" dari
   * "kunjungan trip ini belum pernah sampai ke perangkat". Keduanya menghasilkan tabel yang
   * sama, dan sebelum penanda ini ada, sales melihat peringatan "belum pernah tertarik" di
   * SETIAP trip yang baru dimulai — peringatan yang selalu muncul berhenti dibaca.
   */
  activitiesDao.markFetched(tripId, new Date().toISOString());
}
