import "server-only";
import type { PageResponse, TopupRequest } from "@anekasnack/types";
import { pageResponseSchema, topupRequestSchema } from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";

/** Read model kotak masuk top-up GUDANG (§6.3). */

export const TOPUP_PAGE_SIZE = 20;

export async function listTopupRequestsView(
  page: number,
  status?: TopupRequest["status"],
): Promise<ApiResult<PageResponse<TopupRequest>>> {
  const sp = new URLSearchParams({ page: String(page), size: String(TOPUP_PAGE_SIZE) });
  if (status) sp.set("status", status);
  return serverApiGet<PageResponse<TopupRequest>>(
    `/api/topup-requests?${sp.toString()}`,
    pageResponseSchema(topupRequestSchema),
  );
}

/**
 * Jumlah permintaan yang MENUNGGU — sumber angka banner antrean.
 *
 * `size=1` karena yang dipakai hanya `metadata.totalElements`: banner memberi TAHU ada
 * pekerjaan, bukan menampilkan pekerjaannya. Angkanya dari backend, bukan dihitung dari
 * daftar di layar — daftar itu hanya satu halaman, dan `content.length` akan berhenti
 * di 20 sementara antreannya bisa lebih panjang.
 */
export async function countPendingTopupsView(): Promise<ApiResult<number>> {
  const res = await serverApiGet<PageResponse<TopupRequest>>(
    "/api/topup-requests?status=PENDING&page=0&size=1",
    pageResponseSchema(topupRequestSchema),
  );
  return res.ok ? { ok: true, data: res.data.metadata.totalElements } : res;
}
