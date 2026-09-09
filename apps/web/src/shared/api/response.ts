// Envelope berasal dari paket bersama agar identik dengan mobile/backend.
export type { ApiResponse, PageResponse, PageMetadata } from "@anekasnack/types";
import type { ApiResponse, PageResponse } from "@anekasnack/types";

/** Rakit PageResponse dari array (dipakai route handler mock). */
export function pageOf<T>(
  content: T[],
  page: number,
  size: number,
  totalElements: number,
): PageResponse<T> {
  const totalPages = Math.max(1, Math.ceil(totalElements / size));
  return {
    content,
    metadata: {
      page,
      size,
      totalElements,
      totalPages,
      first: page === 0,
      last: page >= totalPages - 1,
      empty: content.length === 0,
    },
  };
}

function buildPath(req?: Request): string {
  if (!req) return "";
  try {
    return new URL(req.url).pathname;
  } catch {
    return "";
  }
}

function build<T>(
  success: boolean,
  message: string,
  data: T | null,
  errors: unknown,
  status: number,
  req?: Request,
): Response {
  const body: ApiResponse<T> = {
    success,
    message,
    data,
    errors: (errors as ApiResponse<T>["errors"]) ?? null,
    timestamp: new Date().toISOString(),
    path: buildPath(req),
    status,
  };
  return Response.json(body, { status });
}

// ── Success ──────────────────────────────────────────────────────
export const apiSuccess = <T>(data: T, req?: Request): Response =>
  build(true, "Operation successful", data, null, 200, req);
export const apiCreated = <T>(data: T, req?: Request): Response =>
  build(true, "Resource created successfully", data, null, 201, req);
export const apiNoContent = (req?: Request): Response =>
  build(true, "Resource deleted successfully", null, null, 200, req);

// ── Error (errors.code mengikuti katalog §16.2) ──────────────────
export const apiBadRequest = (message: string, code?: string, req?: Request): Response =>
  build(false, message, null, code ? { code } : null, 400, req);
/**
 * Validasi 400 dengan peta field→pesan, bentuk yang sama dengan `GlobalExceptionHandler`
 * backend: `errors: { code: "VALIDATION_FAILED", fields: { sku: "..." } }`. Form butuh
 * pesan yang menempel di field-nya, bukan satu banner yang membuat pengguna menebak
 * input mana yang salah.
 *
 * Peta field DISARANGKAN di `fields`, tidak lagi disebar di samping `code`: outlet punya
 * field bernama `code`, dan versi lama membuat pesan validasinya menimpa kode error
 * sehingga `fieldErrorsOf` membuangnya (lihat `ApiResponse.validationError` snack-common).
 */
export const apiValidationFailed = (
  message: string,
  fieldErrors: Record<string, string>,
  req?: Request,
): Response =>
  build(false, message, null, { code: "VALIDATION_FAILED", fields: fieldErrors }, 400, req);

/**
 * 422 — permintaan sah tapi keadaan sumber daya menolaknya (mis.
 * `OUTLET_HAS_OUTSTANDING_RECEIVABLE`). Backend memakai status ini; tanpa penolong sendiri
 * route mock akan memakai 400 dan layar tidak bisa lagi membedakan "input salah" dari
 * "outlet masih punya tagihan berjalan".
 */
export const apiUnprocessable = (message: string, code: string, req?: Request): Response =>
  build(false, message, null, { code }, 422, req);
export const apiUnauthorized = (message: string, code = "AUTH_TOKEN_INVALID", req?: Request): Response =>
  build(false, message, null, { code }, 401, req);
/**
 * `code` bisa ditimpa karena tidak semua 403 berarti "izin kurang":
 * `AUTH_PLATFORM_NOT_ALLOWED` menolak kombinasi role × platform pada kredensial
 * yang justru BENAR. Menyamakan keduanya jadi `PERMISSION_DENIED` membuat layar
 * login menyuruh pengguna menghubungi owner untuk minta izin, padahal yang perlu
 * ia lakukan adalah membuka aplikasi yang lain.
 */
export const apiForbidden = (
  message: string,
  req?: Request,
  code = "PERMISSION_DENIED",
): Response => build(false, message, null, { code }, 403, req);
export const apiNotFound = (message: string, req?: Request): Response =>
  build(false, message, null, { code: "RESOURCE_NOT_FOUND" }, 404, req);
export const apiConflict = (message: string, req?: Request): Response =>
  build(false, message, null, { code: "DUPLICATE_RESOURCE" }, 409, req);
