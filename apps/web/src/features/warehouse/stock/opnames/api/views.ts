import "server-only";
import type {
  PageResponse,
  Product,
  StockBalance,
  StockLocation,
  StockOpname,
  Trip,
} from "@anekasnack/types";
import {
  pageResponseSchema,
  productSchema,
  stockBalanceSchema,
  stockLocationListSchema,
  stockOpnameSchema,
  tripSchema,
} from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";

/**
 * Read model layar Stock Opname (§5.4). LAYER PERMANEN.
 *
 * **Tanpa route mock** — langsung ke `GET/POST /stock/opnames` yang sudah ada & ber-test
 * di backend (keputusan 13 Agu 2026). Dengan `API_BASE_URL` kosong layar ini merender
 * keadaan gagal-muat.
 */

/** Sama dengan `@PageableDefault(size = 20)` di `StockOpnameController`. */
export const OPNAMES_PAGE_SIZE = 20;

const qs = (params: Record<string, string | number | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

/** `GET /stock/opnames` tidak menerima filter apa pun — hanya paging. */
export async function listOpnamesView(page: number): Promise<ApiResult<PageResponse<StockOpname>>> {
  return serverApiGet<PageResponse<StockOpname>>(
    `/api/stock/opnames${qs({ page, size: OPNAMES_PAGE_SIZE })}`,
    pageResponseSchema(stockOpnameSchema),
  );
}

/**
 * SELURUH lokasi aktif — gudang MAUPUN van.
 *
 * Opname van akhir trip adalah separuh alasan layar ini dibuat (TECH_DEBT T-17):
 * menyaring `WAREHOUSE` di sini akan membuat kebuntuan tutup trip tetap ada.
 */
export async function listLocationsView(): Promise<ApiResult<StockLocation[]>> {
  return serverApiGet<StockLocation[]>(
    `/api/stock/locations${qs({ isActive: "true" })}`,
    stockLocationListSchema,
  );
}

/**
 * Saldo di satu lokasi — dasar baris hitung fisik.
 *
 * TANPA filter kondisi: opname menghitung SEMUA yang ada, termasuk barang rusak. Van
 * yang menyisakan barang `SPOILED` justru yang menahan trip ditutup (guard `close`
 * menghitung seluruh kondisi), jadi menyaring `GOOD` di sini akan menampilkan van kosong
 * tepat pada kasus yang paling perlu dilihat.
 *
 * `size` besar dengan sengaja: yang dibutuhkan seluruh saldo lokasi itu sebagai daftar
 * kerja, bukan satu halaman yang harus di-scroll sambil menghitung barang fisik.
 */
export async function listBalancesAtLocationView(
  locationId: string,
): Promise<ApiResult<StockBalance[]>> {
  const res = await serverApiGet<PageResponse<StockBalance>>(
    `/api/stock/balances${qs({ locationId, page: 0, size: 200 })}`,
    pageResponseSchema(stockBalanceSchema),
  );
  return res.ok ? { ok: true, data: res.data.content } : res;
}

/**
 * Trip yang sedang BERJALAN — pilihan `tripId` saat lokasi yang diopname bertipe VAN.
 *
 * Hanya `IN_PROGRESS`: opname van dilakukan di akhir trip yang masih berjalan (menutupnya
 * justru yang mengakhirinya). Trip `PLANNED` vannya belum dimuat, jadi tak ada yang
 * dihitung; trip `CLOSED` sudah selesai dan bukunya terkunci.
 */
export async function listRunningTripsView(): Promise<ApiResult<PageResponse<Trip>>> {
  return serverApiGet<PageResponse<Trip>>(
    `/api/trips${qs({ status: "IN_PROGRESS", page: 0, size: 50 })}`,
    pageResponseSchema(tripSchema),
  );
}

/** Produk AKTIF untuk combobox "Tambah produk" — mencari di server. */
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
