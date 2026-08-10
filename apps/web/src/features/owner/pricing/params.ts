/**
 * State URL daftar price code (§4.6). MURNI — tanpa `server-only`, karena toolbar dan
 * panel adalah komponen KLIEN; mengimpor konstanta dari `api/views.ts` akan ikut menarik
 * `server-client.ts` ke bundel browser (alasan lengkap di `owner/products/params.ts`).
 */
import { parsePanel, withPanel, type PanelState } from "@/shared/lib/panel-params";

/** Sama dengan `@PageableDefault(size = 20)` di `PriceCodeController`. */
export const PRICE_CODES_PAGE_SIZE = 20;

/**
 * Daftar price code hanya punya SATU filter: pencarian.
 *
 * Tidak ada tab status maupun filter lain, dan itu keputusan — jumlah daftar harga
 * dihitung dengan jari, sehingga setiap penyaring tambahan hanya menyembunyikan baris
 * yang sebenarnya muat di satu layar.
 */
export interface PriceCodeQuery {
  search: string;
  page: number;
}

export const EMPTY_PRICE_CODE_QUERY: PriceCodeQuery = { search: "", page: 0 };

/** Nilai searchParams Next bisa berupa array bila kuncinya muncul dua kali di URL. */
type RawParam = string | string[] | undefined;

const firstOf = (raw: RawParam): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

export function parsePriceCodeQuery(sp: Record<string, RawParam>): PriceCodeQuery {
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
 * daftar kosong, yang terbaca sebagai "tidak ada price code" alih-alih "halaman 2 dari
 * hasil baru tidak ada".
 */
export function buildPricingHref(
  current: PriceCodeQuery,
  patch: Partial<PriceCodeQuery> = {},
  pathname = "/owner/pricing",
): string {
  const next: PriceCodeQuery = {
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

/** Tautan ke halaman detail. Berbeda dari Outlet: di sini detail memang punya isi sendiri. */
export const priceCodeDetailHref = (id: string): string => `/owner/pricing/${id}`;

/**
 * Keadaan panel dibaca/dirakit lewat helper BERSAMA di `shared/lib/panel-params` —
 * aturannya (siapa menang saat `?new=1&edit=x` bertabrakan, filter ikut terbawa saat
 * ditutup) harus identik di semua layar master data, bukan kebetulan mirip.
 */
export type PricingPanel = PanelState;

export const parsePricingPanel = parsePanel;

/** URL daftar + keadaan panel. Filter ikut agar menutup panel tak me-reset daftar. */
export function buildPricingPanelHref(
  current: PriceCodeQuery,
  panel: PanelState,
  pathname = "/owner/pricing",
): string {
  return withPanel(buildPricingHref(current, { page: current.page }, pathname), panel);
}
