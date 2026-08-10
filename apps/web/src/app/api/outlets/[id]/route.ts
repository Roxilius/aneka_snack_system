import {
  apiConflict,
  apiNoContent,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
} from "@/shared/api/response";
import { deleteOutlet, findOutlet, outletCodeTaken, updateOutletRow } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";
import { outletFieldsOf, validateOutletBody } from "../_validate";

// KLASTER MOCK. Meniru §4.5: GET satuan (outlet:read) + PUT update (outlet:update)
// + DELETE soft-delete (outlet:delete).

/** Sumber halaman detail `/owner/outlets/{id}` — sebelumnya endpoint ini memang tak ada. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  const outlet = findOutlet(id);
  if (!outlet) return apiNotFound("Outlet tidak ditemukan", req);
  return apiSuccess(outlet, req);
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  const existing = findOutlet(id);
  if (!existing) return apiNotFound("Outlet tidak ditemukan", req);

  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const result = validateOutletBody(raw);
  if (!result.ok) return apiValidationFailed("Validation failed", result.errors, req);

  const { code } = result.body;
  if (code && outletCodeTaken(code, id)) {
    return apiConflict(`Outlet dengan kode '${code}' sudah ada`, req);
  }

  /**
   * REPLACE penuh, seperti `OutletServiceImpl.apply()` — field opsional yang tidak
   * dikirim memang dikosongkan. `status`, `createdAt`, `approvedAt`, dan `approvalNotes`
   * TIDAK ikut: status hanya berubah lewat aksi Setujui, dan menyimpan form biasa tak
   * boleh diam-diam membatalkan persetujuan yang sudah diberikan.
   */
  const updated = updateOutletRow(id, outletFieldsOf(result.body));
  if (!updated) return apiNotFound("Outlet tidak ditemukan", req);
  return apiSuccess(updated, req);
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  if (!findOutlet(id)) return apiNotFound("Outlet tidak ditemukan", req);

  // Soft delete di backend. Tidak ada jejak kode yang disimpan: `outlets.code` UNIQUE
  // biasa, jadi kodenya memang boleh dipakai ulang — beda dari SKU produk.
  deleteOutlet(id);
  return apiNoContent(req);
}
