/**
 * State URL daftar rute (§4.7). MURNI — tanpa `server-only`, karena toolbar dan panel
 * adalah komponen KLIEN; mengimpor konstanta dari `api/views.ts` akan ikut menarik
 * `server-client.ts` ke bundel browser (alasan lengkap di `owner/products/params.ts`).
 */
import { parsePanel, withPanel, type PanelState } from "@/shared/lib/panel-params";

/** Sama dengan `@PageableDefault(size = 20)` di `RouteController`. */
export const ROUTES_PAGE_SIZE = 20;

/**
 * Daftar rute hanya punya SATU filter: pencarian nama.
 *
 * Tidak ada filter "dipakai trip" maupun status, dan itu keputusan — jumlah rute
 * dihitung dengan jari (satu rute per wilayah operasi), sehingga setiap penyaring
 * tambahan hanya menyembunyikan baris yang sebenarnya muat di satu layar.
 */
export interface RouteQuery {
  search: string;
  page: number;
}

export const EMPTY_ROUTE_QUERY: RouteQuery = { search: "", page: 0 };

/** Nilai searchParams Next bisa berupa array bila kuncinya muncul dua kali di URL. */
type RawParam = string | string[] | undefined;

const firstOf = (raw: RawParam): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

export function parseRouteQuery(sp: Record<string, RawParam>): RouteQuery {
  const rawPage = Number.parseInt(firstOf(sp.page), 10);
  return {
    search: firstOf(sp.search),
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 0,
  };
}

/**
 * Rakit URL daftar dari query + perubahan.
 *
 * `page` di-RESET ke 0 pada setiap perubahan filter kecuali perubahan `page` itu
 * sendiri: mengetik pencarian baru saat sedang di halaman 2 hampir selalu menghasilkan
 * daftar kosong, yang terbaca sebagai "tidak ada rute" alih-alih "halaman 2 dari hasil
 * baru tidak ada".
 */
export function buildRoutesHref(
  current: RouteQuery,
  patch: Partial<RouteQuery> = {},
  pathname = "/owner/routes",
): string {
  const next: RouteQuery = {
    ...current,
    ...patch,
    page: "page" in patch ? (patch.page ?? 0) : 0,
  };

  const qs = new URLSearchParams();
  if (next.search) qs.set("search", next.search);
  if (next.page > 0) qs.set("page", String(next.page));

  const query = qs.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/**
 * Tautan ke halaman detail — di sini detail memang punya isi sendiri (penyusun urutan
 * kunjungan), sama seperti daftar Harga Outlet dan berbeda dari daftar Outlet.
 */
export const routeDetailHref = (id: string): string => `/owner/routes/${id}`;

/**
 * Keadaan panel dibaca/dirakit lewat helper BERSAMA di `shared/lib/panel-params` —
 * aturannya (siapa menang saat `?new=1&edit=x` bertabrakan, filter ikut terbawa saat
 * ditutup) harus identik di semua layar master data, bukan kebetulan mirip.
 */
export type RoutesPanel = PanelState;

export const parseRoutesPanel = parsePanel;

/** URL daftar + keadaan panel. Filter ikut agar menutup panel tak me-reset daftar. */
export function buildRoutesPanelHref(
  current: RouteQuery,
  panel: PanelState,
  pathname = "/owner/routes",
): string {
  return withPanel(buildRoutesHref(current, { page: current.page }, pathname), panel);
}
