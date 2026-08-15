/**
 * State URL daftar trip (§6.1) — MURNI, tanpa `"use client"` dan tanpa `server-only`.
 *
 * Ditaruh di `shared/` karena DUA layar memakainya: `/owner/trips` (perencanaan &
 * penutupan) dan `/warehouse/trips` (memilih trip yang mau dimuat vannya). Keduanya
 * menyaring himpunan yang sama lewat parameter backend yang sama, jadi aturannya harus
 * identik — bukan kebetulan mirip. Menyalinnya per fitur berarti tab "Berjalan" di satu
 * layar suatu saat menyaring hal yang berbeda dari tab bernama sama di layar lain.
 *
 * Alasan yang sama sudah menaruh `panel-params` di sini. Dan `features/*` memang tidak
 * boleh saling impor, jadi berbagi lewat `shared/` adalah SATU-SATUNYA jalan yang tidak
 * menduplikasi aturan.
 */
import type { TripStatus } from "@anekasnack/types";

/** Sama dengan `@PageableDefault(size = 20)` di `TripController`. */
export const TRIPS_PAGE_SIZE = 20;

/** Label Indonesia status trip — satu tempat untuk tabel, badge, dan header. */
export const TRIP_STATUS_LABEL: Record<TripStatus, string> = {
  PLANNED: "Direncanakan",
  IN_PROGRESS: "Berjalan",
  CLOSED: "Selesai",
};

/**
 * Tab status di layar.
 *
 * Ketiganya adalah status backend apa adanya — tidak ada tab buatan seperti "perlu
 * ditutup", meski trip berjalan yang sudah lewat rencana selesai memang pekerjaan yang
 * menunggu. Tab semacam itu menjanjikan penyaringan yang tidak dilayani `GET /trips`,
 * sehingga halaman kedua dan seterusnya akan berbohong.
 */
export type TripStatusFilter = "all" | "planned" | "in_progress" | "closed";

export interface TripQuery {
  salesUserId: string;
  status: TripStatusFilter;
  page: number;
}

export const EMPTY_TRIP_QUERY: TripQuery = {
  salesUserId: "",
  status: "all",
  page: 0,
};

/** Nilai searchParams Next bisa berupa array bila kuncinya muncul dua kali di URL. */
type RawParam = string | string[] | undefined;

const firstOf = (raw: RawParam): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

const STATUS_BY_PARAM: Record<string, TripStatusFilter> = {
  PLANNED: "planned",
  IN_PROGRESS: "in_progress",
  CLOSED: "closed",
};

/**
 * `fallback` ada karena kedua layar punya keadaan baku yang BERBEDA dan keduanya benar:
 * owner membuka "Semua" (menyembunyikan trip yang baru direncanakan akan mengundang
 * pembuatan ganda), gudang membuka "Direncanakan" (muat van adalah pekerjaan H-1, dan
 * daftar yang dibuka dengan trip selesai di dalamnya hanya menambah baris yang harus
 * dilewati). Nilai tak dikenal ikut jatuh ke fallback: URL salah ketik lebih baik
 * menampilkan sesuatu daripada daftar kosong yang terbaca sebagai data hilang.
 */
export function parseTripQuery(
  sp: Record<string, RawParam>,
  fallback: TripStatusFilter = "all",
): TripQuery {
  const rawPage = Number.parseInt(firstOf(sp.page), 10);
  return {
    salesUserId: firstOf(sp.salesUserId),
    status: STATUS_BY_PARAM[firstOf(sp.status)] ?? fallback,
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 0,
  };
}

/** Tab layar → parameter `status` backend (`all` berarti filter tidak dikirim). */
export function statusParam(status: TripStatusFilter): TripStatus | undefined {
  if (status === "planned") return "PLANNED";
  if (status === "in_progress") return "IN_PROGRESS";
  if (status === "closed") return "CLOSED";
  return undefined;
}

/**
 * Rakit URL daftar dari query + perubahan.
 *
 * `page` di-RESET ke 0 pada setiap perubahan filter kecuali perubahan `page` itu
 * sendiri: berpindah sales saat sedang di halaman 3 hampir selalu menghasilkan daftar
 * kosong, yang terbaca sebagai "tidak ada trip" alih-alih "halaman 3 dari hasil baru
 * tidak ada".
 *
 * Status ditulis ke URL BILA BUKAN `all` — termasuk saat ia kebetulan sama dengan
 * bakunya sebuah layar. Kalau nilai baku dihilangkan, tautan `/warehouse/trips` yang
 * dikirim ke staf akan membuka tab berbeda dari yang dilihat pengirimnya begitu bakunya
 * suatu saat digeser.
 */
export function buildTripsHref(
  current: TripQuery,
  patch: Partial<TripQuery> = {},
  pathname = "/owner/trips",
): string {
  const next: TripQuery = {
    ...current,
    ...patch,
    page: "page" in patch ? (patch.page ?? 0) : 0,
  };

  const qs = new URLSearchParams();
  if (next.salesUserId) qs.set("salesUserId", next.salesUserId);
  const status = statusParam(next.status);
  if (status) qs.set("status", status);
  if (next.page > 0) qs.set("page", String(next.page));

  const query = qs.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/**
 * Aksi "Tutup trip" hanya ditawarkan pada trip BERJALAN.
 *
 * `PLANNED` belum punya apa pun untuk direkonsiliasi, dan `CLOSED` ditolak server dengan
 * `TRIP_NOT_ACTIVE`. Menawarkan tombol yang pasti gagal memaksa pengguna menemukan
 * aturannya lewat pesan error — pola yang sama sudah dipakai `owner/outlets` (Setujui
 * hanya muncul pada baris `PENDING_APPROVAL`).
 */
export const canCloseTrip = (status: TripStatus): boolean => status === "IN_PROGRESS";

/**
 * Muat van hanya masuk akal selama trip belum ditutup.
 *
 * `PLANNED` justru keadaan yang PALING lazim: memuat vannya itulah yang menaikkan trip ke
 * `IN_PROGRESS`. Muat SUSULAN pada trip berjalan tetap boleh — sales yang kembali ke
 * gudang di tengah rute panjang bukan kasus aneh, dan backend pun hanya menolak `CLOSED`
 * (`VanLoadingServiceImpl`).
 *
 * Ada DI SINI, bukan di `features/owner/trips/selectors.ts`, karena dua layar memutuskan
 * hal yang sama: bar aksi detail owner dan tombol per baris di daftar gudang. Yang kedua
 * sempat menyalinnya sebagai literal `status !== "CLOSED"`, dan salinan itulah yang akan
 * tertinggal begitu aturannya berubah.
 */
export const canLoadVan = (status: TripStatus): boolean => status !== "CLOSED";

/**
 * Label tombol muat van menurut status.
 *
 * Dibedakan karena keduanya pekerjaan yang berbeda: pada trip `PLANNED` ia memulai trip
 * (statusnya berpindah sebagai akibat), pada trip berjalan ia MENAMBAH di atas muatan
 * yang sudah ada. Satu label untuk keduanya membuat penambahan terbaca seperti pemuatan
 * dari nol.
 */
export const loadVanLabel = (status: TripStatus): string =>
  status === "IN_PROGRESS" ? "Muat susulan" : "Muat van";

/** Tautan ke halaman detail trip (milik owner). */
export const tripDetailHref = (id: string): string => `/owner/trips/${id}`;

/** Tautan ke penyusun packing list muat van — layar GUDANG, dijaga `van_loading:create`. */
export const vanLoadingHref = (tripId: string): string =>
  `/warehouse/trips/${tripId}/van-loadings`;
