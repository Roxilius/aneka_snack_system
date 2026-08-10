import { apiSuccess, apiUnauthorized } from "@/shared/api/response";
import { listStockBalances } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

/**
 * KLASTER MOCK. Meniru §5.3: `GET /stock/balances/summary?productId=` (stock:view).
 *
 * GOOD + OBBF = layak jual (PRD §206: OBBF sudah lewat best-before tapi belum
 * kedaluwarsa); SPOILED dipisah. Produk tanpa satu pun baris saldo mengembalikan nol
 * di semua kolom — bukan 404, karena "belum pernah diproduksi" bukan kesalahan.
 */
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const productId = new URL(req.url).searchParams.get("productId") ?? "";

  const rows = listStockBalances().filter((b) => b.productId === productId);
  const sellableQty = rows
    .filter((b) => b.condition !== "SPOILED")
    .reduce((sum, b) => sum + b.qty, 0);
  const spoiledQty = rows
    .filter((b) => b.condition === "SPOILED")
    .reduce((sum, b) => sum + b.qty, 0);

  return apiSuccess(
    {
      productId,
      sellableQty,
      spoiledQty,
      locationCount: new Set(rows.map((b) => b.locationId)).size,
    },
    req,
  );
}
