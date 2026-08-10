import { apiSuccess, apiUnauthorized, pageOf } from "@/shared/api/response";
import { listStockBalances } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

// KLASTER MOCK. Meniru §9: `GET /stock/balances?productId&locationId&condition` (stock:view).
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const url = new URL(req.url);
  const productId = url.searchParams.get("productId");
  const locationId = url.searchParams.get("locationId");
  const condition = url.searchParams.get("condition");
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 50) || 50);

  let items = listStockBalances();
  if (productId) items = items.filter((b) => b.productId === productId);
  if (locationId) items = items.filter((b) => b.locationId === locationId);
  if (condition) items = items.filter((b) => b.condition === condition);

  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}
