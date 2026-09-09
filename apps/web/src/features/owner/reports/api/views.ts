import "server-only";
import type {
  FocListPage,
  Outlet,
  PageResponse,
  Product,
  ReportExport,
  StockLocation,
  User,
} from "@anekasnack/types";
import {
  focListSchema,
  outletSchema,
  pageResponseSchema,
  productSchema,
  reportExportPageSchema,
  stockLocationListSchema,
  userSchema,
} from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import {
  EXPORT_HISTORY_PAGE_SIZE,
  FOC_PAGE_SIZE,
  type ExportQuery,
  type FocQuery,
} from "../params";

/**
 * Read model Laporan Owner (§10.A.2 / UC-O-22). LAYER PERMANEN.
 *
 * **Tanpa route mock** — dibangun langsung di atas `GET /foc-transactions` (keputusan
 * 13 Agu 2026, lihat CLAUDE.md). Dengan `API_BASE_URL` kosong bagian FOC merender
 * keadaan gagal-muat, bukan data karangan.
 */

const qs = (params: Record<string, string | number | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

/**
 * Satu halaman pemberian barang gratis BESERTA rekap periodenya.
 *
 * Dipanggil TANPA `tripId`/`outletId`/`activityId`: laporan ini memang melintasi seluruh
 * trip — pertanyaannya "berapa banyak barang keluar cuma-cuma bulan ini", bukan "trip
 * ini memberi apa saja" (yang sudah dijawab halaman kunjungan).
 *
 * Rekapnya menempel di respons yang sama, jadi KPI dan daftarnya tidak bisa menyimpang:
 * keduanya lahir dari satu filter yang sama pada satu permintaan yang sama.
 */
export async function listFocReportView(query: FocQuery): Promise<ApiResult<FocListPage>> {
  const path = `/api/foc-transactions${qs({
    page: query.page,
    size: FOC_PAGE_SIZE,
    dateFrom: query.dateFrom || undefined,
    dateTo: query.dateTo || undefined,
    reason: query.reason || undefined,
  })}`;
  return serverApiGet<FocListPage>(path, focListSchema);
}

/**
 * Riwayat ekspor MILIK pengguna yang sedang login (UC-O-26 §19).
 *
 * Lingkupnya ditetapkan SERVER dari token — tak ada parameter pemilik di sini, dan itu
 * disengaja: lingkup yang bisa disebutkan pemanggil bukan lingkup sama sekali.
 *
 * Dipanggil ulang tiap sepuluh detik oleh `AutoRefresh` selama masih ada job berjalan,
 * jadi halamannya kecil (10). Responsnya tidak memuat byte berkas sama sekali — backend
 * membacanya lewat projection tersendiri, dan unduhan punya endpointnya sendiri.
 */
export async function listReportExportsView(
  query: ExportQuery,
): Promise<ApiResult<PageResponse<ReportExport>>> {
  const path = `/api/report-exports${qs({
    page: query.page,
    size: EXPORT_HISTORY_PAGE_SIZE,
  })}`;
  return serverApiGet<PageResponse<ReportExport>>(path, reportExportPageSchema);
}

// ── Pemasok dropdown saringan ekspor ─────────────────────────────────────────
//
// Keempatnya disalin bentuknya dari fitur lain, BUKAN diimpor: `features/*` dilarang
// saling impor, dan menaikkannya ke `shared/` belum sepadan — yang dibagi cuma empat
// baris query string, sementara `shared/` yang memuat pemanggilan endpoint domain akan
// menjadi tempat penampungan yang tak punya pemilik. Yang benar-benar dibagi (bentuk
// `ComboboxPage`, `COMBOBOX_PAGE_SIZE`) memang sudah di `shared/lib/combobox`.

/** Outlet untuk combobox saringan — mekanisme dropdown yang SAMA dengan layar lain. */
export async function searchOutletsView(
  search: string,
  size: number,
): Promise<ApiResult<PageResponse<Outlet>>> {
  const path = `/api/outlets${qs({ page: 0, size, search: search || undefined, sort: "name,asc" })}`;
  return serverApiGet<PageResponse<Outlet>>(path, pageResponseSchema(outletSchema));
}

/**
 * Sales untuk combobox saringan.
 *
 * Endpointnya dijaga `user:manage`, sedangkan halaman ini dijaga `report:export` —
 * keduanya kebetulan hanya dimiliki OWNER hari ini, tapi mereka izin yang BERBEDA dan
 * bisa menyimpang kelak. Bila itu terjadi, yang gagal cuma dropdown-nya, bukan seluruh
 * layar: kegagalannya sudah ditangani sebagai daftar kosong.
 */
export async function searchSalesUsersView(
  search: string,
  size: number,
): Promise<ApiResult<PageResponse<User>>> {
  const path = `/api/users${qs({ page: 0, size, role: "SALES_STAFF", search: search || undefined })}`;
  return serverApiGet<PageResponse<User>>(path, pageResponseSchema(userSchema));
}

/** Produk AKTIF untuk combobox saringan. */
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

/**
 * SELURUH lokasi aktif — bukan hanya gudang.
 *
 * Laporan stok memang menyentuh van dan lokasi titip; menyaring `WAREHOUSE` di sini akan
 * membuat saldo van mustahil diekspor, padahal justru itu yang dicari saat menutup trip.
 * Endpointnya membalas daftar polos tanpa paginasi, jadi pencariannya disaring di sisi
 * Server Action — satu-satunya dropdown di layar ini yang begitu, sebab lokasinya memang
 * belasan dan endpointnya tak melayani `search`.
 */
export async function listLocationsView(): Promise<ApiResult<StockLocation[]>> {
  return serverApiGet<StockLocation[]>(
    `/api/stock/locations${qs({ isActive: "true" })}`,
    stockLocationListSchema,
  );
}
