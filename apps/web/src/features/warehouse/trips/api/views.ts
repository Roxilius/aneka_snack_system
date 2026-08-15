import "server-only";
import { z } from "zod";
import type {
  PageResponse,
  Product,
  StockBalance,
  StockCondition,
  StockLocation,
  Trip,
  TripDetail,
  VanLoading,
} from "@anekasnack/types";
import {
  pageResponseSchema,
  productSchema,
  stockBalanceSchema,
  stockLocationListSchema,
  tripDetailSchema,
  tripSchema,
  vanLoadingSchema,
} from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import {
  TRIPS_PAGE_SIZE,
  statusParam,
  type TripQuery,
} from "@/shared/lib/trip-params";

/**
 * Read model layar Trip GUDANG (§6.1) — memilih trip yang mau dimuat vannya, lalu
 * menyusun packing listnya.
 *
 * Endpoint yang dipakai SAMA dengan layar owner (`GET /trips`, `GET /trips/{id}`), dan
 * itu disengaja: menambahkan jalur baca kedua untuk data yang sama berarti dua tempat
 * yang bisa berbeda. Yang membedakan hanya izinnya (`trip:read`, dipegang gudang sejak
 * V003 §9.11) dan apa yang ditampilkan.
 */

const qs = (params: Record<string, string | number | boolean | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

export async function listTripsView(query: TripQuery): Promise<ApiResult<PageResponse<Trip>>> {
  const path = `/api/trips${qs({
    page: query.page,
    size: TRIPS_PAGE_SIZE,
    salesUserId: query.salesUserId || undefined,
    status: statusParam(query.status),
  })}`;
  return serverApiGet<PageResponse<Trip>>(path, pageResponseSchema(tripSchema));
}

export async function getTripView(id: string): Promise<ApiResult<TripDetail>> {
  return serverApiGet<TripDetail>(`/api/trips/${id}`, tripDetailSchema);
}

/**
 * Cacah trip yang MENUNGGU dimuat — sumber angka banner antrean di dashboard gudang.
 *
 * `PLANNED` adalah himpunan yang tepat: memuat van itulah yang menaikkan trip ke
 * `IN_PROGRESS` (tidak ada aksi "Mulai trip"), jadi trip berjalan sudah pasti pernah
 * dimuat. Menghitung `PLANNED` + `IN_PROGRESS` akan melaporkan pekerjaan yang sudah
 * selesai sebagai pekerjaan yang menunggu.
 *
 * `size=1` karena yang dipakai hanya `metadata.totalElements` — banner memberi TAHU ada
 * pekerjaan, bukan menampilkan pekerjaannya. Pola yang sama dengan
 * `countPendingTopupsView`.
 */
export async function countTripsToLoadView(): Promise<ApiResult<number>> {
  const res = await serverApiGet<PageResponse<Trip>>(
    `/api/trips${qs({ status: "PLANNED", page: 0, size: 1 })}`,
    pageResponseSchema(tripSchema),
  );
  return res.ok ? { ok: true, data: res.data.metadata.totalElements } : res;
}

/** Lokasi gudang aktif — asal barang pada packing list muat van & cargo. */
export async function listWarehouseLocationsView(): Promise<ApiResult<StockLocation[]>> {
  return serverApiGet<StockLocation[]>(
    `/api/stock/locations${qs({ type: "WAREHOUSE", isActive: true })}`,
    stockLocationListSchema,
  );
}

/**
 * Saldo stok di satu lokasi.
 *
 * Dua pemakai dengan kebutuhan BERBEDA, dan itulah kenapa `condition` opsional:
 * - gudang asal → `"GOOD"`, sebab hanya barang layak yang boleh dimuat, dan peringatan
 *   "melebihi stok" harus menghitung himpunan yang sama dengan yang akan dipindahkan;
 * - isi VAN → tanpa filter, sebab barang rusak yang tertinggal di van justru yang
 *   menahan trip ditutup (`POST /trips/{id}/close` menghitung SEMUA kondisi). Menyaring
 *   `GOOD` di sana akan menampilkan van kosong tepat pada kasus yang paling perlu dilihat.
 *
 * `size` besar dengan sengaja: yang dibutuhkan adalah SELURUH saldo lokasi itu sebagai
 * kamus, bukan satu halaman. Instalasi ini punya belasan produk.
 */
export async function listStockAtLocationView(
  locationId: string,
  condition?: StockCondition,
): Promise<ApiResult<StockBalance[]>> {
  const res = await serverApiGet<PageResponse<StockBalance>>(
    `/api/stock/balances${qs({ locationId, condition, page: 0, size: 200 })}`,
    pageResponseSchema(stockBalanceSchema),
  );
  return res.ok ? { ok: true, data: res.data.content } : res;
}

/**
 * Riwayat muat van sebuah trip (`GET /trips/{id}/van-loadings`, `van_loading:read`).
 *
 * Melengkapi saldo stok, tidak menggantikannya: movement diagregasi per (produk,
 * kondisi), sehingga "178 pcs sanjai" tak lagi menyebut Kardus A dan Kardus B — padahal
 * label kemasan itulah yang dicocokkan staf terhadap barang fisik.
 *
 * Tanpa halaman, mengikuti backend: satu trip hanya punya segelintir dokumen muat.
 */
export async function listVanLoadingsView(tripId: string): Promise<ApiResult<VanLoading[]>> {
  return serverApiGet<VanLoading[]>(
    `/api/trips/${tripId}/van-loadings`,
    z.array(vanLoadingSchema),
  );
}

/** Produk AKTIF untuk pemilih baris packing list — dipakai Server Action combobox. */
export async function searchProductsView(
  search: string,
  size: number,
): Promise<ApiResult<PageResponse<Product>>> {
  const path = `/api/products${qs({
    page: 0,
    size,
    search: search || undefined,
    isActive: true,
    sort: "name,asc",
  })}`;
  return serverApiGet<PageResponse<Product>>(path, pageResponseSchema(productSchema));
}
