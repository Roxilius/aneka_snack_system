import "server-only";
import type {
  Category,
  PageResponse,
  PriceCodeItem,
  Product,
  ProductForecast,
  ProductionBatch,
  StockBalance,
  StockMovement,
  StockSummary,
} from "@anekasnack/types";
import {
  categorySchema,
  pageResponseSchema,
  priceCodeItemListSchema,
  productForecastListSchema,
  productSchema,
  productionBatchSchema,
  stockBalanceSchema,
  stockMovementSchema,
  stockSummarySchema,
} from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import { PRODUCTS_PAGE_SIZE, isActiveParam, type ProductQuery } from "../params";

/**
 * Read model layar Produk. Setiap fungsi mengembalikan `ApiResult<T>` (bukan `T | null`)
 * agar layar bisa membedakan "sesi habis" dari "server rusak" — lihat komentar panjang
 * di `server-client.ts`. Halaman detail memanggil beberapa di antaranya secara PARALEL
 * dalam Suspense terpisah supaya kartu stok yang lambat tidak menahan judul dan harga.
 */

const qs = (params: Record<string, string | number | boolean | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

// ── Daftar & detail produk ───────────────────────────────────────────────────
export async function listProductsView(
  query: ProductQuery,
): Promise<ApiResult<PageResponse<Product>>> {
  const path = `/api/products${qs({
    page: query.page,
    size: PRODUCTS_PAGE_SIZE,
    search: query.search || undefined,
    categoryId: query.categoryId || undefined,
    isActive: isActiveParam(query.status),
    sort: "name,asc",
  })}`;
  return serverApiGet<PageResponse<Product>>(path, pageResponseSchema(productSchema));
}

/** Detail satu produk — satu-satunya sumber `description`; daftar tidak mengirimnya. */
export async function getProductView(id: string): Promise<ApiResult<Product>> {
  return serverApiGet<Product>(`/api/products/${id}`, productSchema);
}

// ── Kategori (dropdown filter & form) ────────────────────────────────────────
/**
 * Satu halaman kategori untuk dropdown — dipakai Server Action pemasok combobox.
 *
 * Menggantikan penarikan `size=200` yang dulu dilakukan sekali di server lalu disaring
 * di browser. Dropdown kini mekanisme BERSAMA dengan outlet dan provinsi: yang mencari
 * adalah server, sehingga komponennya tidak perlu tahu daftarnya berisi 3 baris atau
 * 3.000 (alasan lengkap di `shared/ui/combobox.tsx`).
 */
export async function searchCategoriesView(
  search: string,
  size: number,
): Promise<ApiResult<PageResponse<Category>>> {
  const path = `/api/categories${qs({
    page: 0,
    size,
    search: search || undefined,
    sort: "name,asc",
  })}`;
  return serverApiGet<PageResponse<Category>>(path, pageResponseSchema(categorySchema));
}

/**
 * Melabeli filter kategori yang sedang aktif. URL hanya menyimpan `categoryId`, dan
 * dropdown-nya mencari di server — tanpa ini toolbar hanya bisa menampilkan UUID
 * sampai pengguna membuka daftarnya.
 */
export async function getCategoryView(id: string): Promise<ApiResult<Category>> {
  return serverApiGet<Category>(`/api/categories/${id}`, categorySchema);
}

// ── Sumber halaman detail ────────────────────────────────────────────────────
export async function listProductBalancesView(
  productId: string,
): Promise<ApiResult<StockBalance[]>> {
  const res = await serverApiGet<PageResponse<StockBalance>>(
    `/api/stock/balances${qs({ productId, page: 0, size: 100 })}`,
    pageResponseSchema(stockBalanceSchema),
  );
  return res.ok ? { ok: true, data: res.data.content } : res;
}

/**
 * Total layak jual (GOOD+OBBF) vs rusak — dihitung BACKEND.
 *
 * Sebelumnya dijumlahkan di frontend dari baris `/stock/balances`, menyimpang dari
 * "angka agregat SELALU dari BE" (conventions.md §1). Endpoint-nya kini ada, jadi
 * penjumlahan itu dihapus — bukan disimpan sebagai cadangan yang bisa menyimpang diam-diam.
 */
export async function getProductStockSummaryView(
  productId: string,
): Promise<ApiResult<StockSummary>> {
  return serverApiGet<StockSummary>(
    `/api/stock/balances/summary${qs({ productId })}`,
    stockSummarySchema,
  );
}

export async function listProductMovementsView(
  productId: string,
  size = 8,
): Promise<ApiResult<StockMovement[]>> {
  const res = await serverApiGet<PageResponse<StockMovement>>(
    `/api/stock/movements${qs({ productId, page: 0, size })}`,
    pageResponseSchema(stockMovementSchema),
  );
  return res.ok ? { ok: true, data: res.data.content } : res;
}

export async function listProductBatchesView(
  productId: string,
  size = 5,
): Promise<ApiResult<ProductionBatch[]>> {
  const res = await serverApiGet<PageResponse<ProductionBatch>>(
    `/api/production-batches${qs({ productId, page: 0, size })}`,
    pageResponseSchema(productionBatchSchema),
  );
  return res.ok ? { ok: true, data: res.data.content } : res;
}

/**
 * Produk ini muncul di price code mana saja, berapa (§4.6).
 *
 * Menggantikan `GET /outlet-product-prices?productId=`: harga tidak lagi ditetapkan per
 * toko melainkan per GOLONGAN pelanggan, jadi pertanyaan yang bisa dijawab pun berubah
 * — bukan lagi "outlet mana yang punya harga khusus" tetapi "daftar harga mana yang
 * memuat produk ini". Backend mengirim List polos di sini, BUKAN PageResponse.
 */
export async function listProductPriceCodesView(
  productId: string,
): Promise<ApiResult<PriceCodeItem[]>> {
  return serverApiGet<PriceCodeItem[]>(
    `/api/price-codes/items${qs({ productId })}`,
    priceCodeItemListSchema,
  );
}

/**
 * Forecast satu produk (§14.4).
 *
 * Selama modul sales belum ada, backend mengukur "terjual" dari stok yang KELUAR ke
 * outlet, bukan dari baris invoice — konsinyasi yang belum laku ikut terhitung, jadi
 * angkanya cenderung lebih besar dari permintaan sebenarnya. Layar menyebutkan itu.
 */
export async function getProductForecastView(
  productId: string,
): Promise<ApiResult<ProductForecast | null>> {
  const res = await serverApiGet<ProductForecast[]>(
    `/api/forecast/products${qs({ productId, period: 30 })}`,
    productForecastListSchema,
  );
  return res.ok ? { ok: true, data: res.data[0] ?? null } : res;
}
