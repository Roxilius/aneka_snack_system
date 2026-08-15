import {
  apiForbidden,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiUnprocessable,
  apiValidationFailed,
} from "@/shared/api/response";
import { closeTrip } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { PERMISSIONS } from "@anekasnack/constants";

/**
 * KLASTER MOCK. Meniru §6.1: `POST /trips/{id}/close` (`trip:close`, OWNER).
 *
 * TIDAK menerima `opnameItems[]` — opname van adalah langkah GUDANG yang terpisah dan
 * sudah ada. Menggabungkannya berarti satu permintaan menghitung fisik sekaligus menutup
 * buku, sehingga selisih opname tak pernah sempat diperiksa siapa pun sebelum terkunci.
 *
 * Dua penolakan yang WAJIB ditiru agar layar berperilaku sama di kedua mode: van yang
 * belum kosong (E1) dan trip yang sudah `CLOSED` (E2 → `TRIP_NOT_ACTIVE`).
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.TRIP_CLOSE)) {
    return apiForbidden("Tidak punya izin menutup trip", req);
  }

  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  const cashDeposited = Number(body.cashDeposited);
  const createdTz = typeof body.createdTz === "string" ? body.createdTz : "";
  const errors: Record<string, string> = {};
  if (!Number.isInteger(cashDeposited) || cashDeposited < 0) {
    errors.cashDeposited = "Setoran wajib berupa bilangan bulat rupiah, minimal 0.";
  }
  if (!createdTz) errors.createdTz = "Zona waktu wajib dikirim klien.";
  if (Object.keys(errors).length > 0) {
    return apiValidationFailed("Periksa kembali setoran", errors, req);
  }

  const hasil = closeTrip(id, {
    cashDeposited,
    notes: typeof body.notes === "string" ? body.notes.trim() || null : null,
    createdTz,
  });

  if ("error" in hasil) {
    if (hasil.error === "NOT_FOUND") return apiNotFound(hasil.message, req);
    // Van belum kosong memakai `VALIDATION_FAILED`, bukan kode sendiri: backend pun
    // menolaknya sebagai BusinessException ber-`VALIDATION_FAILED`, dan pesannya yang
    // menyebutkan berapa pcs tersisa — itulah yang berguna bagi owner.
    const code = hasil.error === "TRIP_NOT_ACTIVE" ? "TRIP_NOT_ACTIVE" : "VALIDATION_FAILED";
    return apiUnprocessable(hasil.message, code, req);
  }

  return apiSuccess({ id, tripId: id, ...hasil.closure, createdTz }, req);
}
