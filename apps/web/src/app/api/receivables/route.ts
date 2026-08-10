import { apiSuccess, apiUnauthorized, apiValidationFailed } from "@/shared/api/response";
import { receivableOf } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

/**
 * KLASTER MOCK. Meniru §13: `GET /receivables?outletId` (invoice:read).
 *
 * SELALU membalas satu objek — termasuk untuk outlet yang belum pernah bertransaksi
 * (nol semua, status PAID). Bukan 404: layar membedakan "belum ada transaksi" dari
 * "lunas" lewat `outstandingInvoiceCount`, dan 404 di sana terbaca sebagai kegagalan.
 */
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);

  const outletId = new URL(req.url).searchParams.get("outletId")?.trim();
  if (!outletId) {
    return apiValidationFailed("Validation failed", { outletId: "Outlet wajib diisi." }, req);
  }
  return apiSuccess(receivableOf(outletId), req);
}
