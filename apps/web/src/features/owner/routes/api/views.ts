import "server-only";
import type { Outlet, PageResponse, Route } from "@anekasnack/types";
import { outletSchema, pageResponseSchema, routeSchema } from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import { ROUTES_PAGE_SIZE, type RouteQuery } from "../params";

/**
 * Read model layar Rute (§4.7). Setiap fungsi mengembalikan `ApiResult<T>` (bukan
 * `T | null`) agar layar bisa membedakan "sesi habis" dari "server rusak" — lihat
 * komentar panjang di `server-client.ts`.
 */

const qs = (params: Record<string, string | number | boolean | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

export async function listRoutesView(
  query: RouteQuery,
): Promise<ApiResult<PageResponse<Route>>> {
  const path = `/api/routes${qs({
    page: query.page,
    size: ROUTES_PAGE_SIZE,
    search: query.search || undefined,
    sort: "name,asc",
  })}`;
  return serverApiGet<PageResponse<Route>>(path, pageResponseSchema(routeSchema));
}

/** Rute + SELURUH susunannya — satu-satunya sumber halaman `/owner/routes/{id}`. */
export async function getRouteView(id: string): Promise<ApiResult<Route>> {
  return serverApiGet<Route>(`/api/routes/${id}`, routeSchema);
}

/**
 * Satu halaman outlet untuk dropdown "tambah outlet" — dipakai Server Action pemasok
 * combobox.
 *
 * Hanya outlet AKTIF: outlet yang masih menunggu persetujuan belum boleh dikunjungi,
 * dan memasukkannya ke rute berarti menjadwalkan kunjungan ke toko yang secara resmi
 * belum ada. Mekanisme dropdown-nya sendiri sama persis dengan provinsi & kategori —
 * 6 baris terlihat, sisanya dicari di server.
 */
export async function searchOutletsView(
  search: string,
  size: number,
): Promise<ApiResult<PageResponse<Outlet>>> {
  const path = `/api/outlets${qs({
    page: 0,
    size,
    search: search || undefined,
    status: "ACTIVE",
    sort: "name,asc",
  })}`;
  return serverApiGet<PageResponse<Outlet>>(path, pageResponseSchema(outletSchema));
}
