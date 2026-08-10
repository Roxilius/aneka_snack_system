/**
 * State URL daftar kategori (§4.3). MURNI — tanpa `server-only`, karena paginasi dan
 * panel adalah komponen klien (alasan lengkap di `owner/products/params.ts`).
 *
 * Jauh lebih sederhana daripada Produk, dan itu mengikuti backend: `GET /categories`
 * hanya menerima `Pageable` — **tidak ada `search` maupun filter**. Menambahkan kotak
 * cari di layar akan menjanjikan sesuatu yang tak bisa ditepati server.
 */
import { parsePanel, withPanel, type PanelState } from "@/shared/lib/panel-params";

/** Sama dengan `@PageableDefault(size = 20)` di `CategoryController`. */
export const CATEGORIES_PAGE_SIZE = 20;

export interface CategoryQuery {
  page: number;
}

export const EMPTY_CATEGORY_QUERY: CategoryQuery = { page: 0 };

type RawParam = string | string[] | undefined;

const firstOf = (raw: RawParam): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

export function parseCategoryQuery(sp: Record<string, RawParam>): CategoryQuery {
  const rawPage = Number.parseInt(firstOf(sp.page), 10);
  // Halaman negatif/omong kosong dijepit: `page=-1` sampai ke backend sebagai Pageable
  // tak valid, dan `page=abc` jadi NaN yang mengosongkan daftar tanpa satu pun pesan.
  return { page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 0 };
}

export function buildCategoriesHref(
  current: CategoryQuery,
  patch: Partial<CategoryQuery> = {},
  pathname = "/owner/categories",
): string {
  const page = patch.page ?? current.page;
  return page > 0 ? `${pathname}?page=${page}` : pathname;
}

export type CategoryPanel = PanelState;
export const parseCategoryPanel = parsePanel;

export function buildCategoryPanelHref(
  current: CategoryQuery,
  panel: PanelState,
  pathname = "/owner/categories",
): string {
  return withPanel(buildCategoriesHref(current, {}, pathname), panel);
}
