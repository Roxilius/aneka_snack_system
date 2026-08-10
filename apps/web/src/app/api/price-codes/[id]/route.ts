import {
  apiBadRequest,
  apiConflict,
  apiNoContent,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
} from "@/shared/api/response";
import {
  deletePriceCode,
  findPriceCode,
  priceCodeInUse,
  priceCodeTaken,
  updatePriceCodeRow,
} from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";
import { validatePriceCodeBody } from "../_validate";

// KLASTER MOCK. Meniru §4.6: GET satuan (+ isinya) · PUT update · DELETE soft-delete.

/** Satu-satunya sumber halaman `/owner/pricing/{id}`: detail + SELURUH isinya. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  const priceCode = findPriceCode(id);
  if (!priceCode) return apiNotFound("Price code tidak ditemukan", req);
  return apiSuccess(priceCode, req);
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  if (!findPriceCode(id)) return apiNotFound("Price code tidak ditemukan", req);

  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const result = validatePriceCodeBody(raw);
  if (!result.ok) return apiValidationFailed("Validation failed", result.errors, req);

  if (priceCodeTaken(result.body.code, id)) {
    return apiConflict(`Price code dengan kode '${result.body.code}' sudah ada`, req);
  }

  // Isi (harga per produk) TIDAK ikut di sini — ia punya endpointnya sendiri
  // (`PUT /{id}/items`), supaya mengubah nama tidak pernah bisa menghapus harga.
  const updated = updatePriceCodeRow(id, result.body);
  if (!updated) return apiNotFound("Price code tidak ditemukan", req);
  return apiSuccess(updated, req);
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  if (!findPriceCode(id)) return apiNotFound("Price code tidak ditemukan", req);

  /**
   * Guard yang sama dengan `PriceCodeServiceImpl.delete` — 400, bukan 409: ini bukan
   * bentrok identitas melainkan urutan kerja yang belum dipenuhi. Layar menampilkan
   * penolakan ini sebagai jalan keluar ("pindahkan outletnya dulu"), bukan kegagalan buntu.
   */
  if (priceCodeInUse(id)) {
    return apiBadRequest(
      "Price code masih dipakai outlet, pindahkan outletnya dulu",
      "VALIDATION_FAILED",
      req,
    );
  }

  deletePriceCode(id);
  return apiNoContent(req);
}
