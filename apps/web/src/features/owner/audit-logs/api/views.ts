import "server-only";
import type {
  AuditLogDetail,
  AuditLogPage,
  PageResponse,
  User,
} from "@anekasnack/types";
import {
  auditLogDetailSchema,
  auditLogPageSchema,
  pageResponseSchema,
  userSchema,
} from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import { AUDIT_LOGS_PAGE_SIZE, type AuditLogQuery } from "../params";

/**
 * Read model audit log viewer (§20, UC-O-24). LAYER PERMANEN.
 *
 * **Tanpa route mock** — dibangun langsung di atas `GET /audit-logs` (keputusan 13 Agu
 * 2026, lihat CLAUDE.md). Dengan `API_BASE_URL` kosong layar ini merender keadaan
 * gagal-muat, bukan riwayat palsu — dan riwayat palsu di layar audit adalah jenis data
 * palsu yang paling tidak boleh ada.
 */

const qs = (params: Record<string, string | number | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

export async function listAuditLogsView(
  query: AuditLogQuery,
): Promise<ApiResult<AuditLogPage>> {
  const path = `/api/audit-logs${qs({
    page: query.page,
    size: AUDIT_LOGS_PAGE_SIZE,
    entityType: query.entityType || undefined,
    action: query.action || undefined,
    userId: query.userId || undefined,
    dateFrom: query.dateFrom || undefined,
    dateTo: query.dateTo || undefined,
  })}`;
  return serverApiGet<AuditLogPage>(path, auditLogPageSchema);
}

/** Satu baris beserta before/after — dibaca saat dialog detail dibuka. */
export async function getAuditLogView(id: string): Promise<ApiResult<AuditLogDetail>> {
  return serverApiGet<AuditLogDetail>(`/api/audit-logs/${id}`, auditLogDetailSchema);
}

/**
 * Pemasok combobox "pelaku". Bentuknya DISALIN dari fitur lain, bukan diimpor —
 * `features/*` dilarang saling impor.
 *
 * Termasuk akun nonaktif: yang dicari di layar audit justru kerap perbuatan orang yang
 * sudah tidak aktif lagi, dan dropdown yang menyembunyikannya membuat saringan itu
 * mustahil dipakai untuk pertanyaan yang paling sering diajukan kepadanya.
 */
export async function searchAuditUsersView(
  search: string,
  size: number,
): Promise<ApiResult<PageResponse<User>>> {
  const path = `/api/users${qs({
    page: 0,
    size,
    search: search || undefined,
    sort: "fullName,asc",
  })}`;
  return serverApiGet<PageResponse<User>>(path, pageResponseSchema(userSchema));
}
