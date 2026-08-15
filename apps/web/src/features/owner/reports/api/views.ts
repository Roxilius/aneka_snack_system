import "server-only";
import type { FocListPage } from "@anekasnack/types";
import { focListSchema } from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import { FOC_PAGE_SIZE, type FocQuery } from "../params";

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
