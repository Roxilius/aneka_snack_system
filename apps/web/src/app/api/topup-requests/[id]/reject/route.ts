import {
  apiForbidden,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiUnprocessable,
  apiValidationFailed,
} from "@/shared/api/response";
import { rejectTopupRequest } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { PERMISSIONS } from "@anekasnack/constants";

/**
 * KLASTER MOCK. Meniru §6.3: `POST /topup-requests/{id}/reject` (`topup:fulfill`).
 *
 * **Satu-satunya aksi manual pada top-up.** Tidak ada "Penuhi": pemenuhan ADALAH
 * `POST /cargo/shipments` yang menyebut `topupRequestId`, dan statusnya bergerak sendiri
 * (UC-W-13 Alt-A).
 *
 * `reason` WAJIB. Menolak tanpa alasan tidak berguna bagi sales yang sedang berdiri di
 * lapangan dengan van menipis: yang ia butuhkan bukan kata "ditolak", melainkan apakah
 * harus menunggu, meminta lebih sedikit, atau melanjutkan rute tanpa tambahan.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.TOPUP_FULFILL)) {
    return apiForbidden("Tidak punya izin menolak permintaan top-up", req);
  }

  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (!reason) {
    return apiValidationFailed(
      "Alasan penolakan wajib diisi",
      { reason: "Alasan penolakan wajib diisi." },
      req,
    );
  }

  const hasil = rejectTopupRequest(id, reason);
  if ("error" in hasil) {
    if (hasil.error === "NOT_FOUND") return apiNotFound("Permintaan top-up tidak ditemukan", req);
    // Sudah diproses — bisa jadi baru saja dipenuhi cargo oleh staf lain. 422 supaya
    // layar bisa menyuruh memuat ulang, bukan 400 yang menyalahkan isian.
    return apiUnprocessable(
      "Permintaan ini sudah diproses, muat ulang daftarnya.",
      "VALIDATION_FAILED",
      req,
    );
  }
  return apiSuccess(hasil.request, req);
}
