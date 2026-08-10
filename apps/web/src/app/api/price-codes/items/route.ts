import { apiSuccess, apiUnauthorized, apiValidationFailed } from "@/shared/api/response";
import { listPriceCodeItemsByProduct } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

/**
 * KLASTER MOCK. Meniru §4.6 `GET /price-codes/items?productId=` — satu produk muncul
 * di price code mana saja, berapa. Sumber kartu harga pada halaman detail produk.
 *
 * Segmen statis `items` didaftarkan berdampingan dengan `[id]`; Next memenangkan segmen
 * statis, sama seperti backend yang memetakan `/items` sebelum `/{id}` supaya "items"
 * tidak lebih dulu diurai sebagai UUID.
 *
 * Membalas **List polos**, bukan PageResponse — begitulah bentuk
 * `PriceCodeController.itemsByProduct`.
 */
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const productId = new URL(req.url).searchParams.get("productId")?.trim();
  if (!productId) {
    return apiValidationFailed("Validation failed", { productId: "Produk wajib diisi." }, req);
  }
  return apiSuccess(listPriceCodeItemsByProduct(productId), req);
}
