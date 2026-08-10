/**
 * State URL daftar pengguna (§4.1). MURNI — tanpa `server-only`, karena toolbar,
 * paginasi, dan panel adalah komponen KLIEN; mengimpor konstanta dari `api/views.ts`
 * akan ikut menarik `server-client.ts` ke bundel browser (alasan lengkap di
 * `owner/products/params.ts`).
 */
import { parsePanel, withPanel, type PanelState } from "@/shared/lib/panel-params";

/** Sama dengan `@PageableDefault(size = 20)` di `UserController`. */
export const USERS_PAGE_SIZE = 20;

export interface UserQuery {
  search: string;
  /**
   * NAMA peran (mis. `SALES_STAFF`), bukan id — `GET /users?role=` mencocokkan
   * `r.name = :roleName` persis. Menyimpan id di URL akan memaksa layar menerjemahkannya
   * setiap kali, dan tautan yang dikirim ke owner lain jadi tak terbaca.
   */
  roleName: string;
  page: number;
}

export const EMPTY_USER_QUERY: UserQuery = { search: "", roleName: "", page: 0 };

/** Nilai searchParams Next bisa berupa array bila kuncinya muncul dua kali di URL. */
type RawParam = string | string[] | undefined;

const firstOf = (raw: RawParam): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

export function parseUserQuery(sp: Record<string, RawParam>): UserQuery {
  const rawPage = Number.parseInt(firstOf(sp.page), 10);
  return {
    search: firstOf(sp.search),
    roleName: firstOf(sp.role),
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 0,
  };
}

/**
 * Rakit URL daftar dari query + perubahan.
 *
 * `page` di-RESET ke 0 pada setiap perubahan filter kecuali perubahan `page` itu
 * sendiri: berpindah peran saat sedang di halaman 2 hampir selalu menghasilkan daftar
 * kosong, yang terbaca sebagai "tidak ada pengguna" alih-alih "halaman 2 dari hasil baru
 * tidak ada".
 */
export function buildUsersHref(
  current: UserQuery,
  patch: Partial<UserQuery> = {},
  pathname = "/owner/users",
): string {
  const next: UserQuery = {
    ...current,
    ...patch,
    page: "page" in patch ? (patch.page ?? 0) : 0,
  };

  const qs = new URLSearchParams();
  if (next.search) qs.set("search", next.search);
  // Nama parameternya `role`, sama dengan yang diterima backend — URL layar dan URL
  // endpoint berbicara bahasa yang sama.
  if (next.roleName) qs.set("role", next.roleName);
  if (next.page > 0) qs.set("page", String(next.page));

  const query = qs.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/**
 * Keadaan panel dibaca/dirakit lewat helper BERSAMA di `shared/lib/panel-params` —
 * aturannya (siapa menang saat `?new=1&edit=x` bertabrakan, filter ikut terbawa saat
 * ditutup) harus identik di semua layar master data, bukan kebetulan mirip.
 */
export type UserPanel = PanelState;

export const parseUserPanel = parsePanel;

/** URL daftar + keadaan panel. Seluruh filter ikut agar menutup panel tak me-reset daftar. */
export function buildUserPanelHref(
  current: UserQuery,
  panel: PanelState,
  pathname = "/owner/users",
): string {
  return withPanel(buildUsersHref(current, { page: current.page }, pathname), panel);
}
