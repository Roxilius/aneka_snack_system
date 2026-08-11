import { apiSuccess, apiUnauthorized, apiValidationFailed, pageOf } from "@/shared/api/response";
import { listInvoices } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

/**
 * KLASTER MOCK. Meniru §8: `GET /invoices?outletId&tripId&page&size` (invoice:read).
 *
 * Daftar tetap WAJIB ber-lingkup — tidak ada "seluruh invoice" selama layarnya belum
 * ada — tapi lingkupnya boleh `outletId` ATAU `tripId`. Sebelum 12 Agu 2026 hanya
 * `outletId` yang diterima, dan karena invoice WALK-IN ber-`outlet_id` NULL (dan
 * `NULL = ?` tak pernah benar di SQL) penjualan walk-in mustahil terbaca.
 */
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);

  const url = new URL(req.url);
  const outletId = url.searchParams.get("outletId")?.trim() || undefined;
  const tripId = url.searchParams.get("tripId")?.trim() || undefined;
  if (!outletId && !tripId) {
    return apiValidationFailed(
      "Sebutkan outletId atau tripId",
      { outletId: "Isi salah satu: outletId atau tripId." },
      req,
    );
  }
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);

  const items = listInvoices({ outletId, tripId });
  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}
