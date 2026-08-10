import { apiSuccess, apiUnauthorized, pageOf } from "@/shared/api/response";
import { listStockMovements } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

// KLASTER MOCK. Meniru §9: `GET /stock/movements?productId&locationId&refType&dateFrom&dateTo`.
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const url = new URL(req.url);
  const productId = url.searchParams.get("productId");
  const refType = url.searchParams.get("refType");
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);

  let items = listStockMovements();
  if (productId) items = items.filter((m) => m.productId === productId);
  if (refType) items = items.filter((m) => m.refType === refType);
  // Terbaru dulu — sama dengan urutan default backend (`createdAt` desc).
  items = [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}
