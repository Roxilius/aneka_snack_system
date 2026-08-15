import "server-only";
import type {
  PageResponse,
  Product,
  StockLocation,
  StockMovement,
} from "@anekasnack/types";
import {
  pageResponseSchema,
  productSchema,
  stockLocationListSchema,
  stockMovementSchema,
} from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import { MOVEMENTS_PAGE_SIZE, type MovementQuery } from "../params";

/**
 * Read model layar Pergerakan Stok (§5.2). LAYER PERMANEN.
 *
 * **Tanpa route mock** — dibangun langsung di atas `GET /stock/movements` yang sudah ada
 * & ber-test di backend (keputusan 13 Agu 2026, lihat CLAUDE.md). Dengan `API_BASE_URL`
 * kosong layar ini merender keadaan gagal-muat.
 */

const qs = (params: Record<string, string | number | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

export async function listMovementsView(
  query: MovementQuery,
): Promise<ApiResult<PageResponse<StockMovement>>> {
  const path = `/api/stock/movements${qs({
    page: query.page,
    size: MOVEMENTS_PAGE_SIZE,
    productId: query.productId || undefined,
    locationId: query.locationId || undefined,
    refType: query.refType || undefined,
    dateFrom: query.dateFrom || undefined,
    dateTo: query.dateTo || undefined,
  })}`;
  return serverApiGet<PageResponse<StockMovement>>(path, pageResponseSchema(stockMovementSchema));
}

/**
 * SELURUH lokasi aktif — bukan hanya gudang.
 *
 * Mutasi manual memang bisa menyentuh van (mengembalikan sisa trip) dan lokasi titip,
 * dan justru jalur van itulah yang menutup TECH_DEBT T-17. Menyaring `WAREHOUSE` di sini
 * akan membuat kebuntuan tutup trip tetap ada meski layarnya sudah jadi.
 */
export async function listLocationsView(): Promise<ApiResult<StockLocation[]>> {
  return serverApiGet<StockLocation[]>(
    `/api/stock/locations${qs({ isActive: "true" })}`,
    stockLocationListSchema,
  );
}

/** Produk AKTIF untuk combobox — dipakai Server Action pencarian di server. */
export async function searchProductsView(
  search: string,
  size: number,
): Promise<ApiResult<PageResponse<Product>>> {
  const path = `/api/products${qs({
    page: 0,
    size,
    search: search || undefined,
    isActive: "true",
    sort: "name,asc",
  })}`;
  return serverApiGet<PageResponse<Product>>(path, pageResponseSchema(productSchema));
}
