import "server-only";
import type {
  PageResponse,
  Product,
  ProductionBatch,
  StockLocation,
} from "@anekasnack/types";
import {
  pageResponseSchema,
  productSchema,
  productionBatchSchema,
  stockLocationListSchema,
} from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import { BATCHES_PAGE_SIZE, type BatchQuery } from "../params";

/**
 * Read model layar Batch Produksi (§5.1). LAYER PERMANEN.
 *
 * **Tanpa route mock** — langsung ke `GET/POST /production-batches` yang sudah ada di
 * backend (keputusan 13 Agu 2026). Dengan `API_BASE_URL` kosong layar merender keadaan
 * gagal-muat.
 */

const qs = (params: Record<string, string | number | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

export async function listBatchesView(
  query: BatchQuery,
): Promise<ApiResult<PageResponse<ProductionBatch>>> {
  const path = `/api/production-batches${qs({
    page: query.page,
    size: BATCHES_PAGE_SIZE,
    productId: query.productId || undefined,
    dateFrom: query.dateFrom || undefined,
    dateTo: query.dateTo || undefined,
  })}`;
  return serverApiGet<PageResponse<ProductionBatch>>(
    path,
    pageResponseSchema(productionBatchSchema),
  );
}

/**
 * Gudang AKTIF saja — tujuan movement `IN` yang diterbitkan batch ini.
 *
 * Disaring `type=WAREHOUSE` dengan sengaja, berbeda dari layar mutasi & opname yang
 * memuat SELURUH lokasi: barang hasil produksi masuk ke gudang, tidak pernah langsung ke
 * van atau ke tempat titip. Menawarkan lokasi lain di sini berarti menawarkan pilihan
 * yang menghasilkan pembukuan yang salah tanpa ditolak server.
 */
export async function listWarehousesView(): Promise<ApiResult<StockLocation[]>> {
  return serverApiGet<StockLocation[]>(
    `/api/stock/locations${qs({ type: "WAREHOUSE", isActive: "true" })}`,
    stockLocationListSchema,
  );
}

/** Produk AKTIF untuk combobox — dipakai Server Action pencarian di server. */
export async function searchProductsView(
  search: string,
  size: number,
): Promise<ApiResult<PageResponse<Product>>> {
  return serverApiGet<PageResponse<Product>>(
    `/api/products${qs({
      page: 0,
      size,
      search: search || undefined,
      isActive: "true",
      sort: "name,asc",
    })}`,
    pageResponseSchema(productSchema),
  );
}
