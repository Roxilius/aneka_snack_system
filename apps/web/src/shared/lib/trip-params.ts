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

/**
 * Parameter URL → tab layar.
 *
 * `ALL` ikut sejak 26 Agu 2026, dan ia BUKAN status backend — ia satu-satunya cara URL
 * menyatakan "tanpa penyaringan". Sebelumnya "Semua" tak pernah ditulis ke URL, sehingga
 * href tab itu menjadi `/warehouse/trips` polos — dan layar gudang, yang bakunya
 * `planned`, membacanya kembali sebagai "Direncanakan". Akibatnya tab "Semua" di sana
 * MUSTAHIL dipilih: mengekliknya mendarat di tab yang sedang aktif, dan daftar yang tetap
 * kosong terbaca sebagai data yang hilang. `/owner/trips` luput dari gejalanya hanya
 * karena bakunya kebetulan `all`.
 */
const STATUS_BY_PARAM: Record<string, TripStatusFilter> = {
  ALL: "all",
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

/**
 * Tab layar → parameter `status` BACKEND. `all` menjadi `undefined`: penyaringnya memang
 * tidak dikirim.
 *
 * Sengaja TERPISAH dari {@link urlStatusParam} yang menulis URL layar. Keduanya sempat
 * satu fungsi, dan itulah asal bugnya: "tanpa penyaringan" adalah keadaan yang sah untuk
 * DIKATAKAN sebuah URL, tetapi bukan nilai yang bisa dikirim ke `GET /trips`. Satu fungsi
 * untuk dua sisi memaksa salah satunya mengalah, dan yang mengalah adalah URL.
 */
export function statusParam(status: TripStatusFilter): TripStatus | undefined {
  if (status === "planned") return "PLANNED";
  if (status === "in_progress") return "IN_PROGRESS";
  if (status === "closed") return "CLOSED";
  return undefined;
}

/**
 * Tab layar → parameter `status` URL. SELALU terisi, termasuk `ALL`.
 *
 * Itu yang membuat URL menyatakan dirinya sendiri di KEDUA layar: tautan yang dikirim ke
 * staf membuka tab yang sama dengan yang dilihat pengirimnya, apa pun baku layarnya — dan
 * baku yang kelak digeser tidak diam-diam mengubah arti tautan yang sudah beredar.
 */
function urlStatusParam(status: TripStatusFilter): string {
  return statusParam(status) ?? "ALL";
}

/**
 * Rakit URL daftar dari query + perubahan.
 *
 * `page` di-RESET ke 0 pada setiap perubahan filter kecuali perubahan `page` itu
 * sendiri: berpindah sales saat sedang di halaman 3 hampir selalu menghasilkan daftar
 * kosong, yang terbaca sebagai "tidak ada trip" alih-alih "halaman 3 dari hasil baru
 * tidak ada".
 *
 * Status SELALU ditulis ke URL (26 Agu 2026) — termasuk `ALL`, dan termasuk saat ia
 * kebetulan sama dengan bakunya sebuah layar.
 *
 * Sebelumnya `all` dikecualikan, dan pengecualian itu membuat tab "Semua" di
 * `/warehouse/trips` MUSTAHIL dipilih: href-nya menjadi `/warehouse/trips` polos, yang
 * dibaca kembali sebagai baku layar itu — `planned`. Yang terlihat pengguna bukan tab yang
 * tak berpindah, melainkan daftar yang tetap kosong, dan itu terbaca sebagai data yang
 * hilang. Alasan kedua tetap berlaku seperti dulu: tautan yang dikirim ke staf harus
 * membuka tab yang sama dengan yang dilihat pengirimnya, walau baku layarnya suatu saat
 * digeser.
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
  qs.set("status", urlStatusParam(next.status));
  if (next.page > 0) qs.set("page", String(next.page));

  const query = qs.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/**
 * Aksi "Tutup trip" hanya ditawarkan pada trip BERJALAN.
 *
 * `PLANNED` belum punya apa pun untuk direkonsiliasi, dan `CLOSED` ditolak server dengan
 * `TRIP_NOT_ACTIVE`. Menawarkan tombol yang pasti gagal memaksa pengguna menemukan
 * aturannya lewat pesan error — pola yang sama sudah dipakai `owner/outlets` (Hapus
 * outlet tertahan selama tagihannya belum lunas, dan tombolnya menjelaskan sebabnya).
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
