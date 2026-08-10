import {
  apiForbidden,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiUnprocessable,
} from "@/shared/api/response";
import { findOutlet, updateOutletRow } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { PERMISSIONS } from "@anekasnack/constants";

/**
 * KLASTER MOCK. Meniru §4.5: `POST /outlets/{id}/approve` (outlet:approve).
 * Body opsional `{ notes }` → `approval_notes`. Pola route sub-aksi mengikuti
 * `products/[id]/status/route.ts`.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.OUTLET_APPROVE)) {
    return apiForbidden("Tidak punya izin menyetujui outlet", req);
  }

  const { id } = await ctx.params;
  const outlet = findOutlet(id);
  if (!outlet) return apiNotFound("Outlet tidak ditemukan", req);

  // 422, bukan 400: bodynya sah, keadaan outletnya yang menolak. Layar memakai bedanya
  // untuk bilang "outlet ini sudah disetujui" alih-alih "isian salah".
  if (outlet.status !== "PENDING_APPROVAL") {
    return apiUnprocessable(
      `Outlet berstatus ${outlet.status}, tidak bisa di-approve`,
      "OUTLET_NOT_PENDING",
      req,
    );
  }

  const body = (await req.json().catch(() => ({}))) as { notes?: unknown };
  const notes = typeof body.notes === "string" ? body.notes.trim() : "";

  const updated = updateOutletRow(id, {
    status: "ACTIVE",
    approvedAt: new Date().toISOString(),
    // Backend menyetel approvalNotes TANPA syarat — approve tanpa catatan mengosongkan
    // catatan lama. Ditiru apa adanya supaya kedua mode berperilaku sama.
    approvalNotes: notes || null,
  });
  if (!updated) return apiNotFound("Outlet tidak ditemukan", req);
  return apiSuccess(updated, req);
}
