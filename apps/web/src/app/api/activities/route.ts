import { apiSuccess, apiUnauthorized, apiValidationFailed, pageOf } from "@/shared/api/response";
import { listActivitiesByOutlet } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

/**
 * KLASTER MOCK. Meniru §7: `GET /activities?outletId&page&size` (activity:read).
 *
 * Kunjungan DIBATALKAN ikut dikirim — sales datang tapi toko tutup adalah kejadian
 * lapangan yang perlu terlihat owner. Layar yang membedakannya lewat `status`.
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

  const items = listActivitiesByOutlet(outletId);
  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}
