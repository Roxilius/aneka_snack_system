import { apiSuccess, apiUnauthorized, apiValidationFailed, pageOf } from "@/shared/api/response";
import { listInvoicesByOutlet } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

/**
 * KLASTER MOCK. Meniru §8: `GET /invoices?outletId&page&size` (invoice:read).
 *
 * `outletId` WAJIB — sama dengan backend: tidak ada daftar invoice tanpa lingkup
 * outlet, karena layar yang membutuhkannya belum ada.
 */
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);

  const url = new URL(req.url);
  const outletId = url.searchParams.get("outletId")?.trim();
  if (!outletId) {
    return apiValidationFailed("Validation failed", { outletId: "Outlet wajib diisi." }, req);
  }
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);

  const items = listInvoicesByOutlet(outletId);
  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}
