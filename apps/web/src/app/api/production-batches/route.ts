import { apiSuccess, apiUnauthorized, pageOf } from "@/shared/api/response";
import { listProductionBatches } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

// KLASTER MOCK. Meniru §11: `GET /production-batches?productId&dateFrom&dateTo` (stock:view).
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const url = new URL(req.url);
  const productId = url.searchParams.get("productId");
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);

  let items = listProductionBatches();
  if (productId) items = items.filter((b) => b.productId === productId);
  items = [...items].sort((a, b) => (b.productionDate ?? "").localeCompare(a.productionDate ?? ""));

  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}
