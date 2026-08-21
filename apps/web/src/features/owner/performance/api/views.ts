import "server-only";
import type { SalesPerformanceDetail, SalesPerformanceList } from "@anekasnack/types";
import {
  salesPerformanceDetailSchema,
  salesPerformanceListSchema,
} from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import { usesCustomRange, type PerformanceQuery } from "../params";

/**
 * Read model layar Performance per Sales (UC-O-23, §14.5–§14.6). Setiap fungsi
 * mengembalikan `ApiResult<T>` (bukan `T | null`) agar layar bisa membedakan "sesi habis"
 * dari "server rusak" — alasan lengkapnya di `server-client.ts`.
 *
 * Fitur ini BACA-SAJA seluruhnya: tidak ada `actions.ts`, tidak ada Server Action, dan
 * karena itu tidak ada satu pun mutasi yang bisa lahir dari sini. Penilaian tidak
 * mengubah apa pun.
 *
 * **Tanpa route mock** (keputusan 13 Agu 2026): dengan `API_BASE_URL` kosong layar ini
 * merender keadaan gagal-muat, bukan data karangan. Itu bentuk yang dipilih — mau
 * mencobanya, isi env dulu dan nyalakan backend.
 */

type QsValue = string | number | undefined;

const qs = (params: Record<string, QsValue>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.append(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

/**
 * Periode dikirim sebagai preset ATAU rentang sendiri, tidak pernah keduanya.
 *
 * Backend mendahulukan rentang bila keduanya datang (§14.5), jadi mengirim `period`
 * sekaligus akan membuat parameter yang diabaikan tetap tampak berlaku bagi siapa pun
 * yang membaca URL permintaannya.
 */
const periodParams = (query: PerformanceQuery): Record<string, QsValue> =>
  usesCustomRange(query)
    ? { dateFrom: query.dateFrom, dateTo: query.dateTo }
    : { period: query.period };

/**
 * Peringkat seluruh sales aktif pada satu periode.
 *
 * Amplopnya `{ content, summary }` **tanpa `metadata`**: daftar ini tidak berpaginasi
 * (§14.5). Rekapnya dihitung backend atas SELURUH sales, jadi kartu ringkasan DILARANG
 * menjumlahkan `content` sendiri.
 *
 * Daftarnya adalah daftar ORANG, bukan daftar pekerjaan — sales yang belum punya satu pun
 * trip tetap dibalas sebagai baris bernilai nol. Keadaan benar-benar kosong karena itu
 * hanya terjadi bila tak ada satu pun `SALES_STAFF` aktif, dan kalimatnya wajib
 * mengatakan ITU, bukan "tidak ada penjualan".
 */
export async function listSalesPerformanceView(
  query: PerformanceQuery,
): Promise<ApiResult<SalesPerformanceList>> {
  const path = `/api/performance/sales${qs({
    ...periodParams(query),
    sortBy: query.sortBy,
    order: query.order,
  })}`;
  return serverApiGet<SalesPerformanceList>(path, salesPerformanceListSchema);
}

/**
 * Rincian satu sales — KPI, trip, dan tiga daftar dokumen (masing-masing 20 terbaru).
 *
 * `userId` yang bukan `SALES_STAFF` aktif dibalas 404 oleh backend, dan itu benar:
 * halaman ini menilai orang, jadi akun gudang atau akun yang sudah keluar bukan urusan
 * izin melainkan halaman yang memang tidak ada.
 */
export async function getSalesPerformanceDetailView(
  userId: string,
  query: PerformanceQuery,
): Promise<ApiResult<SalesPerformanceDetail>> {
  const path = `/api/performance/sales/${userId}${qs(periodParams(query))}`;
  return serverApiGet<SalesPerformanceDetail>(path, salesPerformanceDetailSchema);
}
