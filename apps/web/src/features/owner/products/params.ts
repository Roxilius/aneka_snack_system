/**
 * Parsing & perakitan query daftar produk (§4.4). MURNI — tanpa `server-only`.
 *
 * Sengaja terpisah dari `api/views.ts`: toolbar (cari, filter kategori, tab status,
 * paginasi) adalah komponen KLIEN, dan mengimpor konstanta dari `views.ts` akan ikut
 * menarik `server-client.ts` (server-only) ke bundel browser — kegagalan build.
 * Alasan yang sama sudah ditulis di `features/owner/dashboard/periods.ts`.
 */
import { parsePanel, withPanel, type PanelState } from "@/shared/lib/panel-params";

/** Sama dengan `@PageableDefault(size = 20)` di `ProductController`. */
export const PRODUCTS_PAGE_SIZE = 20;

export type ProductStatusFilter = "active" | "inactive" | "all";

export interface ProductQuery {
  search: string;
  categoryId: string;
  status: ProductStatusFilter;
  page: number;
}

export const EMPTY_PRODUCT_QUERY: ProductQuery = {
  search: "",
  categoryId: "",
  status: "all",
  page: 0,
};

/** Nilai searchParams Next bisa berupa array bila kuncinya muncul dua kali di URL. */
type RawParam = string | string[] | undefined;

const firstOf = (raw: RawParam): string => (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

function parseStatus(raw: RawParam): ProductStatusFilter {
  const value = firstOf(raw);
  if (value === "true") return "active";
  if (value === "false") return "inactive";
  /**
   * Default "all" — daftar dibuka menampilkan SELURUH produk.
   *
   * Menyembunyikan produk nonaktif secara diam-diam adalah cara termudah membuat owner
   * mengira sebuah produk hilang lalu mendaftarkannya ulang dengan SKU baru — padahal
   * SKU lama tak bisa didaur ulang (§4.4). Nilai tak dikenal ikut jatuh ke sini: URL
   * salah ketik lebih baik menampilkan semuanya daripada daftar kosong yang terbaca
   * sebagai data hilang.
   */
  return "all";
}

export function parseProductQuery(sp: Record<string, RawParam>): ProductQuery {
  const rawPage = Number.parseInt(firstOf(sp.page), 10);
  return {
    search: firstOf(sp.search),
    categoryId: firstOf(sp.categoryId),
    status: parseStatus(sp.isActive),
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 0,
  };
}

/**
 * Keadaan panel dibaca/dirakit lewat helper BERSAMA di `shared/lib/panel-params` —
 * aturannya (siapa menang saat `?new=1&edit=x` bertabrakan, filter ikut terbawa saat
 * ditutup) harus identik di semua layar master data, bukan kebetulan mirip.
 */
export type ProductPanel = PanelState;

export const parseProductPanel = parsePanel;

/** URL daftar + keadaan panel. Seluruh filter ikut agar menutup panel tak me-reset daftar. */
export function buildPanelHref(
  current: ProductQuery,
  panel: PanelState,
  pathname = "/owner/products",
): string {
  return withPanel(buildProductsHref(current, { page: current.page }, pathname), panel);
}

/** `status` → parameter `isActive` backend (`all` berarti filter tidak dikirim). */
export function isActiveParam(status: ProductStatusFilter): boolean | undefined {
  if (status === "active") return true;
  if (status === "inactive") return false;
  return undefined;
}

/**
 * Rakit URL daftar dari query + perubahan.
 *
 * `page` di-RESET ke 0 pada setiap perubahan filter kecuali perubahan `page` itu
 * sendiri: mengubah kategori saat sedang di halaman 3 hampir selalu menghasilkan
 * daftar kosong, yang terbaca sebagai "tidak ada produk" alih-alih "halaman 3 dari
 * hasil baru tidak ada".
 */
export function buildProductsHref(
  current: ProductQuery,
  patch: Partial<ProductQuery>,
  pathname = "/owner/products",
): string {
  const next: ProductQuery = {
    ...current,
    ...patch,
    page: "page" in patch ? (patch.page ?? 0) : 0,
  };

  const qs = new URLSearchParams();
  if (next.search) qs.set("search", next.search);
  if (next.categoryId) qs.set("categoryId", next.categoryId);
  // Status default ("all") tidak ditulis ke URL — hanya penyaringan yang perlu disebut.
  if (next.status !== EMPTY_PRODUCT_QUERY.status) {
    qs.set("isActive", String(next.status === "active"));
  }
  if (next.page > 0) qs.set("page", String(next.page));

  const query = qs.toString();
  return query ? `${pathname}?${query}` : pathname;
}
