import { apiSuccess, apiUnauthorized } from "@/shared/api/response";
import { listProductForecasts } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

/**
 * KLASTER MOCK. Meniru §14.4: `GET /forecast/products?period=30|60|90&productId` (forecast:view).
 * Backend baru punya DTO-nya, belum controller/service (DEV_TASKS — modul reporting).
 */
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const url = new URL(req.url);
  const productId = url.searchParams.get("productId");

  const items = productId
    ? listProductForecasts().filter((f) => f.productId === productId)
    : listProductForecasts();
  return apiSuccess(items, req);
}
