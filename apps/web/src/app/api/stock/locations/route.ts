import { apiForbidden, apiSuccess, apiUnauthorized } from "@/shared/api/response";
import { listStockLocations } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { PERMISSIONS } from "@anekasnack/constants";
import type { StockLocationType } from "@anekasnack/types";

/**
 * KLASTER MOCK. Meniru §5.5: `GET /stock/locations?type&isActive` (`stock:view`).
 *
 * Membalas **List polos**, bukan `PageResponse` — instalasi ini punya empat baris lokasi,
 * dan memaksakan paginasi untuk itu hanya menambah amplop yang harus dibongkar layar.
 * Bentuknya sama dengan `/stock/balances/low-stock`.
 *
 * `stock:view`, bukan `stock:movement`: membaca daftar van bukan kemampuan mengubah stok,
 * dan sales memang memilikinya (V003 §9.10).
 */
export async function GET(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.STOCK_VIEW)) {
    return apiForbidden("Tidak punya izin melihat lokasi stok", req);
  }

  const url = new URL(req.url);
  const type = url.searchParams.get("type");
  const isActive = url.searchParams.get("isActive");

  return apiSuccess(
    listStockLocations({
      type: (type as StockLocationType) || undefined,
      // Absen berarti "jangan saring", bukan "hanya yang aktif" — sama dengan
      // `Boolean isActive` di `StockLocationController` yang memang boleh null.
      isActive: isActive === null ? undefined : isActive === "true",
    }),
    req,
  );
}
