/**
 * State URL daftar outlet (§4.5). MURNI — tanpa `server-only`, karena toolbar,
 * paginasi, dan panel adalah komponen KLIEN; mengimpor konstanta dari `api/views.ts`
 * akan ikut menarik `server-client.ts` ke bundel browser (alasan lengkap di
 * `owner/products/params.ts`).
 */
import type { OutletStatus } from "@anekasnack/types";
import { parsePanel, withPanel, type PanelState } from "@/shared/lib/panel-params";

/** Sama dengan `@PageableDefault(size = 20)` di `OutletController`. */
export const OUTLETS_PAGE_SIZE = 20;

/**
 * Tab status di layar. `pending` ada sebagai tab TERSENDIRI — bukan sekadar hasil
 * penyaringan — karena antrean persetujuan adalah pekerjaan, bukan sudut pandang:
 * banner mengarahkan ke sini, dan tautannya harus bisa dikirim ke owner lain.
 */
export type OutletStatusFilter = "all" | "pending" | "active" | "inactive";

export interface OutletQuery {
  search: string;
  provinceId: string;
  status: OutletStatusFilter;
  page: number;
}

export const EMPTY_OUTLET_QUERY: OutletQuery = {
  search: "",
  provinceId: "",
  status: "all",
  page: 0,
};

/** Nilai searchParams Next bisa berupa array bila kuncinya muncul dua kali di URL. */
type RawParam = string | string[] | undefined;

const firstOf = (raw: RawParam): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

const STATUS_BY_PARAM: Record<string, OutletStatusFilter> = {
  PENDING_APPROVAL: "pending",
  ACTIVE: "active",
  INACTIVE: "inactive",
};

function parseStatus(raw: RawParam): OutletStatusFilter {
  /**
   * Default "all" — daftar dibuka menampilkan SELURUH outlet.
   *
   * Membuka di tab "Aktif" akan menyembunyikan justru yang paling perlu dilihat owner
   * (yang menunggu persetujuan), dan outlet yang tak terlihat gampang didaftarkan ulang
   * oleh sales sebagai baris kedua. Nilai tak dikenal ikut jatuh ke sini: URL salah
   * ketik lebih baik menampilkan semuanya daripada daftar kosong yang terbaca sebagai
   * data hilang.
   */
  return STATUS_BY_PARAM[firstOf(raw)] ?? "all";
}

export function parseOutletQuery(sp: Record<string, RawParam>): OutletQuery {
  const rawPage = Number.parseInt(firstOf(sp.page), 10);
  return {
    search: firstOf(sp.search),
    provinceId: firstOf(sp.provinceId),
    status: parseStatus(sp.status),
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 0,
  };
}

/** Tab layar → parameter `status` backend (`all` berarti filter tidak dikirim). */
export function statusParam(status: OutletStatusFilter): OutletStatus | undefined {
  if (status === "pending") return "PENDING_APPROVAL";
  if (status === "active") return "ACTIVE";
  if (status === "inactive") return "INACTIVE";
  return undefined;
}

/**
 * Rakit URL daftar dari query + perubahan.
 *
 * `page` di-RESET ke 0 pada setiap perubahan filter kecuali perubahan `page` itu
 * sendiri: berpindah provinsi saat sedang di halaman 3 hampir selalu menghasilkan
 * daftar kosong, yang terbaca sebagai "tidak ada outlet" alih-alih "halaman 3 dari
 * hasil baru tidak ada".
 */
export function buildOutletsHref(
  current: OutletQuery,
  patch: Partial<OutletQuery> = {},
  pathname = "/owner/outlets",
): string {
  const next: OutletQuery = {
    ...current,
    ...patch,
    page: "page" in patch ? (patch.page ?? 0) : 0,
  };

  const qs = new URLSearchParams();
  if (next.search) qs.set("search", next.search);
  if (next.provinceId) qs.set("provinceId", next.provinceId);
  // Status default ("all") tidak ditulis ke URL — hanya penyaringan yang perlu disebut.
  const status = statusParam(next.status);
  if (status) qs.set("status", status);
  if (next.page > 0) qs.set("page", String(next.page));

  const query = qs.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/** Tautan ke halaman detail outlet. */
export const outletDetailHref = (id: string): string => `/owner/outlets/${id}`;

/**
 * Keadaan panel dibaca/dirakit lewat helper BERSAMA di `shared/lib/panel-params` —
 * aturannya (siapa menang saat `?new=1&edit=x` bertabrakan, filter ikut terbawa saat
 * ditutup) harus identik di semua layar master data, bukan kebetulan mirip.
 */
export type OutletPanel = PanelState;

export const parseOutletPanel = parsePanel;

/** URL daftar + keadaan panel. Seluruh filter ikut agar menutup panel tak me-reset daftar. */
export function buildOutletPanelHref(
  current: OutletQuery,
  panel: PanelState,
  pathname = "/owner/outlets",
): string {
  return withPanel(buildOutletsHref(current, { page: current.page }, pathname), panel);
}
