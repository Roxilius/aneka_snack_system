import { apiForbidden, apiSuccess, apiUnauthorized, pageOf } from "@/shared/api/response";
import { listOutlets } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { PERMISSIONS } from "@anekasnack/constants";

/**
 * KLASTER MOCK. Meniru §4.5: `GET /outlets/pending-approval` (outlet:approve).
 *
 * Layar hanya memakai `metadata.totalElements`-nya (dipanggil dengan `size=1`) untuk
 * banner antrean. Dijaga izin — itulah sebabnya staf gudang yang cuma punya
 * `outlet:read` tidak melihat banner sama sekali.
 *
 * Di Next, segmen literal menang atas `[id]`, jadi path ini tidak tertelan pola
 * `outlets/[id]` — sama seperti urutan deklarasi di OutletController.
 */
export async function GET(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.OUTLET_APPROVE)) {
    return apiForbidden("Tidak punya izin melihat antrean persetujuan", req);
  }

  const url = new URL(req.url);
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);

  const items = listOutlets().filter((o) => o.status === "PENDING_APPROVAL");
  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}
