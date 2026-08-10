import { apiNotFound, apiSuccess, apiUnauthorized, apiValidationFailed } from "@/shared/api/response";
import { findProduct, updateProduct } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

/**
 * KLASTER MOCK. Meniru §4.4: `PATCH /products/{id}/status` (product:update).
 *
 * Endpoint terpisah dari PUT, sama seperti backend: mengubah status adalah aksi satu
 * klik dari daftar, dan mengirim seluruh body produk untuk itu membuka peluang menimpa
 * harga atau ambang stok dengan nilai basi yang kebetulan masih ada di layar.
 */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  if (!findProduct(id)) return apiNotFound("Produk tidak ditemukan", req);

  const body = (await req.json().catch(() => ({}))) as { isActive?: unknown };
  if (typeof body.isActive !== "boolean") {
    return apiValidationFailed(
      "Validation failed",
      { isActive: "Status wajib diisi (true/false)." },
      req,
    );
  }

  const updated = updateProduct(id, { isActive: body.isActive });
  if (!updated) return apiNotFound("Produk tidak ditemukan", req);
  return apiSuccess(updated, req);
}
