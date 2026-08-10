import "server-only";
import type {
  Activity,
  Invoice,
  Outlet,
  PageResponse,
  PriceCode,
  Province,
  Receivable,
  Route,
  SalesSummary,
} from "@anekasnack/types";
import {
  activitySchema,
  invoiceSchema,
  outletSchema,
  pageResponseSchema,
  priceCodeSchema,
  provinceSchema,
  receivableSchema,
  routeSchema,
  salesSummarySchema,
} from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import { OUTLETS_PAGE_SIZE, statusParam, type OutletQuery } from "../params";

/**
 * Read model layar Outlet (§4.5). Setiap fungsi mengembalikan `ApiResult<T>` (bukan
 * `T | null`) agar layar bisa membedakan "sesi habis" dari "server rusak" — lihat
 * komentar panjang di `server-client.ts`.
 */

const qs = (params: Record<string, string | number | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

export async function listOutletsView(
  query: OutletQuery,
): Promise<ApiResult<PageResponse<Outlet>>> {
  const path = `/api/outlets${qs({
    page: query.page,
    size: OUTLETS_PAGE_SIZE,
    search: query.search || undefined,
    provinceId: query.provinceId || undefined,
    status: statusParam(query.status),
    sort: "name,asc",
  })}`;
  return serverApiGet<PageResponse<Outlet>>(path, pageResponseSchema(outletSchema));
}

/**
 * Jumlah outlet yang menunggu persetujuan — sumber angka di banner antrean.
 *
 * `size=1` karena yang dipakai hanya `metadata.totalElements`: banner memberi TAHU ada
 * pekerjaan, bukan menampilkan pekerjaannya. Angkanya dari backend, bukan dihitung dari
 * daftar di layar — daftar itu hanya satu halaman, dan `content.length` akan berhenti
 * di 20 sementara antreannya bisa lebih panjang.
 *
 * Endpoint-nya dijaga `outlet:approve`, jadi hanya dipanggil bila pengguna memegangnya
 * (page yang memutuskan) — memanggilnya tanpa izin hanya menghasilkan 403 yang berisik.
 */
export async function countPendingOutletsView(): Promise<ApiResult<number>> {
  const res = await serverApiGet<PageResponse<Outlet>>(
    "/api/outlets/pending-approval?page=0&size=1",
    pageResponseSchema(outletSchema),
  );
  return res.ok ? { ok: true, data: res.data.metadata.totalElements } : res;
}

/** Satu halaman provinsi untuk dropdown — dipakai Server Action pemasok combobox. */
export async function searchProvincesView(
  search: string,
  size: number,
): Promise<ApiResult<PageResponse<Province>>> {
  const path = `/api/provinces${qs({ page: 0, size, search: search || undefined })}`;
  return serverApiGet<PageResponse<Province>>(path, pageResponseSchema(provinceSchema));
}

/**
 * Melabeli filter provinsi yang sedang aktif. URL hanya menyimpan `provinceId`, dan
 * dropdown-nya mencari di server — tanpa ini toolbar hanya bisa menampilkan UUID
 * sampai pengguna membuka daftarnya.
 */
export async function getProvinceView(id: string): Promise<ApiResult<Province>> {
  return serverApiGet<Province>(`/api/provinces/${id}`, provinceSchema);
}

/**
 * Satu halaman price code untuk dropdown assignment (§4.6) — dipakai Server Action
 * pemasok combobox.
 *
 * Mekanisme yang SAMA dengan provinsi dan kategori meski daftarnya pendek: satu jenis
 * dropdown yang bekerja satu cara, bukan dua yang tampak sama tapi berbeda begitu
 * jumlah price code bertambah.
 */
export async function searchPriceCodesView(
  search: string,
  size: number,
): Promise<ApiResult<PageResponse<PriceCode>>> {
  const path = `/api/price-codes${qs({
    page: 0,
    size,
    search: search || undefined,
    sort: "code,asc",
  })}`;
  return serverApiGet<PageResponse<PriceCode>>(path, pageResponseSchema(priceCodeSchema));
}

// ── Sumber halaman detail `/owner/outlets/{id}` ──────────────────────────────
/**
 * Satu outlet. Sebelum sesi ini `GET /outlets/{id}` memang tidak ada — daftar outlet
 * satu-satunya jalan membaca outlet, dan itu yang membuat halaman detail mustahil.
 */
export async function getOutletView(id: string): Promise<ApiResult<Outlet>> {
  return serverApiGet<Outlet>(`/api/outlets/${id}`, outletSchema);
}

/** KPI "Penjualan 30 hari" — dihitung BACKEND, bukan dijumlahkan dari daftar invoice. */
export async function getOutletSalesSummaryView(
  outletId: string,
  days = 30,
): Promise<ApiResult<SalesSummary>> {
  return serverApiGet<SalesSummary>(
    `/api/invoices/summary${qs({ outletId, days })}`,
    salesSummarySchema,
  );
}

/** Piutang berjalan — satu objek, selalu ada (outlet tanpa transaksi = nol, PAID). */
export async function getOutletReceivableView(
  outletId: string,
): Promise<ApiResult<Receivable>> {
  return serverApiGet<Receivable>(
    `/api/receivables${qs({ outletId })}`,
    receivableSchema,
  );
}

/**
 * Transaksi terakhir. `size` kecil karena kartunya memang ringkasan — jumlah
 * SELURUHNYA dibaca dari `metadata.totalElements`, bukan dari panjang daftar ini.
 */
export async function listOutletInvoicesView(
  outletId: string,
  size = 5,
): Promise<ApiResult<PageResponse<Invoice>>> {
  return serverApiGet<PageResponse<Invoice>>(
    `/api/invoices${qs({ outletId, page: 0, size })}`,
    pageResponseSchema(invoiceSchema),
  );
}

/** Riwayat kunjungan beserta fotonya. */
export async function listOutletActivitiesView(
  outletId: string,
  size = 5,
): Promise<ApiResult<PageResponse<Activity>>> {
  return serverApiGet<PageResponse<Activity>>(
    `/api/activities${qs({ outletId, page: 0, size })}`,
    pageResponseSchema(activitySchema),
  );
}

/**
 * Rute yang MEMUAT outlet ini. Disaring di server (`?outletId=`) — menarik seluruh
 * rute lalu memfilter di layar akan melewatkan rute yang tidak termuat di halaman
 * pertama, dan kartunya diam-diam berbunyi "tidak masuk rute".
 */
export async function listOutletRoutesView(
  outletId: string,
): Promise<ApiResult<Route[]>> {
  const res = await serverApiGet<PageResponse<Route>>(
    `/api/routes${qs({ outletId, page: 0, size: 20 })}`,
    pageResponseSchema(routeSchema),
  );
  return res.ok ? { ok: true, data: res.data.content } : res;
}

/**
 * Isi price code yang dipakai outlet — sumber kartu harga di halaman detail.
 *
 * Dipanggil HANYA bila outletnya punya price code; outlet tanpa code memakai harga
 * dasar untuk seluruh produk dan tidak perlu permintaan apa pun.
 */
export async function getPriceCodeView(id: string): Promise<ApiResult<PriceCode>> {
  return serverApiGet<PriceCode>(`/api/price-codes/${id}`, priceCodeSchema);
}
