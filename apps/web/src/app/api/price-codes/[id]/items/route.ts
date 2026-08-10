import {
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
} from "@/shared/api/response";
import { findPriceCode, findProduct, replacePriceCodeItems } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";
import { validateItemsBody } from "../../_validate";

/**
 * KLASTER MOCK. Meniru §4.6 `PUT /price-codes/{id}/items` — GANTI SELURUH ISI.
 *
 * Produk yang TIDAK ada di payload dihapus itemnya, artinya kembali memakai
 * `product.basePrice`. Itulah satu-satunya cara membatalkan harga khusus: layar
 * menyunting beberapa harga sekaligus lalu menyimpan sekali, dan "hapus harga khusus"
 * jadi sekadar mengosongkan isian tanpa endpoint delete tersendiri.
 */
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  if (!findPriceCode(id)) return apiNotFound("Price code tidak ditemukan", req);

  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const result = validateItemsBody(raw);
  if (!result.ok) return apiValidationFailed("Validation failed", result.errors, req);

  // Produk ngawur = 404, sama dengan `PriceCodeServiceImpl.replaceItems` — bukan
  // diabaikan diam-diam, yang akan membuat sebagian harga hilang tanpa pesan apa pun.
  const unknown = result.entries.find((entry) => !findProduct(entry.productId));
  if (unknown) return apiNotFound(`Produk ${unknown.productId} tidak ditemukan`, req);

  replacePriceCodeItems(id, result.entries);
  // Balasan = detail lengkap setelah disimpan, seperti backend: layar langsung memakai
  // angka baru tanpa perlu satu putaran permintaan lagi.
  return apiSuccess(findPriceCode(id), req);
}
