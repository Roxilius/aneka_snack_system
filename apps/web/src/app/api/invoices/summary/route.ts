import { apiSuccess, apiUnauthorized, apiValidationFailed } from "@/shared/api/response";
import { salesSummaryOf } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

/**
 * KLASTER MOCK. Meniru §8: `GET /invoices/summary?outletId&days` (invoice:read).
 *
 * Segmen statis `summary` berdampingan dengan daftar `/invoices` — Next memenangkan
 * segmen statis, sama seperti backend yang memetakannya sebagai path tersendiri.
 *
 * Angkanya DIHITUNG di `mock-store`, bukan dibaca dari fixture: menjumlahkan di sini
 * berarti mode mock tidak pernah menguji jendela waktunya.
 */
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);

  const url = new URL(req.url);
  const outletId = url.searchParams.get("outletId")?.trim();
  if (!outletId) {
    return apiValidationFailed("Validation failed", { outletId: "Outlet wajib diisi." }, req);
  }
  // Default 30 hari, sama dengan @RequestParam(defaultValue = "30") di backend.
  const days = Math.max(1, Number(url.searchParams.get("days") ?? 30) || 30);

  return apiSuccess(salesSummaryOf(outletId, days), req);
}
