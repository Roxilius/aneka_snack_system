import { apiSuccess, apiUnauthorized, pageOf } from "@/shared/api/response";
import { listActivities } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

/**
 * KLASTER MOCK. Meniru §7: `GET /activities?outletId&tripId&status&page&size`
 * (activity:read). Ketiga filter OPSIONAL.
 *
 * Kunjungan DIBATALKAN ikut dikirim — sales datang tapi toko tutup adalah kejadian
 * lapangan yang perlu terlihat owner. Layar yang membedakannya lewat `status`.
 *
 * `outletId` TIDAK lagi wajib (12 Agu 2026). Sejak walk-in dilipat menjadi activity
 * ia tak punya outlet sama sekali, sehingga mewajibkan `outletId` membuat seluruh
 * penjualan walk-in tak terjangkau — di mock maupun di backend nyata.
 */
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);

  const url = new URL(req.url);
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);

  const items = listActivities({
    outletId: url.searchParams.get("outletId")?.trim() || undefined,
    tripId: url.searchParams.get("tripId")?.trim() || undefined,
    status: url.searchParams.get("status")?.trim() || undefined,
  });
  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}
