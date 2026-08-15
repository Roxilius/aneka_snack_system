import {
  apiForbidden,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
} from "@/shared/api/response";
import { findTripDetail } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { PERMISSIONS } from "@anekasnack/constants";

/**
 * KLASTER MOCK. Meniru §6.1: `GET /trips/{id}` (`trip:read`) → detail + `summary`.
 *
 * `summary` DITURUNKAN dari state (`tripSummaryOf`), bukan angka tertulis. Empat angka
 * penjualannya nol karena backend nyata pun membalas nol selama sisi tulis modul
 * penjualan belum ada (TECH_DEBT T-2) — bukan karena mock-nya belum diisi.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.TRIP_READ)) {
    return apiForbidden("Tidak punya izin melihat trip", req);
  }

  const { id } = await ctx.params;
  const trip = findTripDetail(id);
  if (!trip) return apiNotFound("Trip tidak ditemukan", req);
  return apiSuccess(trip, req);
}
