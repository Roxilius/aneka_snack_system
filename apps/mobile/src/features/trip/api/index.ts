import { tripSchema } from "@anekasnack/contracts";
import { env } from "@/src/config/env";
import { tripsDao } from "@/src/db/dao";
import { apiFetch } from "@/src/services/http/client";

/**
 * Baca-online trip berjalan, dengan penulisan TEMBUS ke cache SQLite.
 *
 * Alasan seluruh dokumen lapangan dibaca per-endpoint (bukan lewat `/sync/pull`), alasan
 * hasilnya SELALU ditulis ke cache alih-alih disimpan di state layar, dan aturan klaster
 * mock yang berlaku bagi keenam jalur baca ini ditulis sekali di `src/sync/field.ts` —
 * modul yang memanggil semuanya. Yang di bawah hanya yang khas milik trip.
 */

/**
 * `GET /trips/current` — trip milik pemanggil; `null` saat sales antar-trip.
 *
 * Dibaca LEBIH DULU dan berurutan oleh orkestrator: lima daftar lainnya menyaring memakai
 * `tripId` yang baru diperoleh di sini.
 *
 * KLASTER MOCK: short-circuit saat `env.useMock` — cache-nya sudah di-seed
 * `bootstrap/seed.ts`, jadi pull inert. Hapus blok itu saat BE rilis; lihat
 * docs/FE-MOCK-CHECKLIST.md.
 */
export async function refreshCurrentTrip(): Promise<void> {
  if (env.useMock) return;
  const trip = await apiFetch("/api/trips/current", tripSchema.nullable());
  tripsDao.saveCurrent(trip);
}
