import {
  cargoShipmentSchema,
  expenseListSchema,
  pageResponseSchema,
  stockTitipSchema,
  topupRequestSchema,
  tripSchema,
} from "@anekasnack/contracts";
import { env } from "@/src/config/env";
import {
  cargoShipmentsDao,
  outboxDao,
  stockTitipsDao,
  topupRequestsDao,
  tripExpensesDao,
  tripsDao,
} from "@/src/db/dao";
import { apiFetch } from "@/src/services/http/client";

/**
 * Baca-online untuk layar Trip, dengan penulisan TEMBUS ke cache SQLite.
 *
 * Kenapa tidak lewat `/sync/pull` seperti katalog dan outlet: perakit endpoint itu belum
 * ada sama sekali (TECH_DEBT T-3, hanya DTO-nya yang sudah ditulis). Dokumen lapangan
 * karena itu dibaca per-endpoint memakai izin yang memang sudah dipegang sales
 * (`expense:read`, `topup:read`, `cargo:read`, `titip:read`) — dan `trip:read_own` untuk
 * tripnya sendiri.
 *
 * Hasilnya SELALU ditulis ke cache, bukan disimpan di state layar: itulah yang membuat
 * layar tetap terisi saat jaringan hilang, dan yang membuat baris optimistic hidup
 * berdampingan dengan baris server dalam satu daftar.
 *
 * KLASTER MOCK: setiap fungsi di sini short-circuit saat `env.useMock` — cache-nya sudah
 * di-seed `bootstrap/seed.ts`, jadi pull inert (pola yang sama dengan `sync/engine.ts`).
 * Hapus blok itu saat BE rilis; lihat docs/FE-MOCK-CHECKLIST.md.
 */

const qs = (params: Record<string, string | number | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

/**
 * `clientId` entri yang MASIH mengantre — dasar pembersihan baris optimistic.
 *
 * Dibaca sekali per penyegaran dan dipakai ketiga daftar: entri yang sudah terkirim (atau
 * gagal permanen) berarti barisnya boleh hilang, karena versi server akan datang lewat
 * pembacaan yang sama ini.
 */
const masihMengantre = (): string[] => outboxDao.listPending().map((entry) => entry.clientId);

/** `GET /trips/current` — trip milik pemanggil; `null` saat sales antar-trip. */
export async function refreshCurrentTrip(): Promise<void> {
  if (env.useMock) return;
  const trip = await apiFetch("/api/trips/current", tripSchema.nullable());
  tripsDao.saveCurrent(trip);
}

/** `GET /expenses?tripId=` — riwayat biaya trip berjalan. */
export async function refreshExpenses(tripId: string): Promise<void> {
  if (env.useMock) return;
  const page = await apiFetch(
    `/api/expenses${qs({ tripId, page: 0, size: 100 })}`,
    expenseListSchema,
  );
  tripExpensesDao.upsertMany(page.content.content);
  tripExpensesDao.prunePending(masihMengantre());
}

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

/** `GET /cargo/shipments?tripId=` — kiriman untuk trip ini, termasuk yang sudah diambil. */
export async function refreshCargoShipments(tripId: string): Promise<void> {
  if (env.useMock) return;
  const page = await apiFetch(
    `/api/cargo/shipments${qs({ tripId, page: 0, size: 100 })}`,
    pageResponseSchema(cargoShipmentSchema),
  );
  cargoShipmentsDao.upsertMany(page.content);
}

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

/**
 * Segarkan SELURUH data trip sekali jalan — dipakai tarik-untuk-segarkan di tab Trip.
 *
 * Trip dibaca lebih dulu dan berurutan, sisanya paralel: keempat daftar berikutnya
 * membutuhkan `tripId` yang baru saja diperoleh, dan menjalankannya berbarengan dengan
 * pembacaan trip berarti menyaring memakai id yang sudah usang.
 *
 * Kegagalan satu daftar tidak menjatuhkan yang lain (`allSettled`): sales yang sinyalnya
 * putus-putus lebih baik mendapat tiga dari empat daftar daripada nol.
 */
export async function refreshTripData(): Promise<void> {
  if (env.useMock) return;
  await refreshCurrentTrip();
  const trip = tripsDao.getCurrent();
  if (!trip) return;
  await Promise.allSettled([
    refreshExpenses(trip.id),
    refreshTopupRequests(trip.id),
    refreshCargoShipments(trip.id),
    refreshTitips(),
  ]);
}
