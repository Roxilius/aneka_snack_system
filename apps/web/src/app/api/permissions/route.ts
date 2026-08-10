import { PERMISSIONS } from "@anekasnack/constants";
import { apiForbidden, apiSuccess, apiUnauthorized } from "@/shared/api/response";
import { listPermissions } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";

/**
 * KLASTER MOCK. Meniru `GET /permissions` (§4.2, `user:manage`) — List polos, read-only,
 * urut `resource, action`.
 *
 * Belum ada layar yang memakainya: matriks izin per peran (`PUT /roles/{id}/permissions`)
 * sengaja DI LUAR cakupan layar Pengguna — 40+ izin × 3 peran, dan pola drafnya lebih
 * dekat ke `owner/pricing/[id]`. Endpoint-nya tetap dibuat supaya klaster §4.2 utuh dan
 * layar `/owner/roles` berikutnya tidak perlu membuka lagi paket ini.
 */
export async function GET(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.USER_MANAGE)) {
    return apiForbidden("Tidak punya izin user:manage", req);
  }
  const sorted = [...listPermissions()].sort(
    (a, b) => a.resource.localeCompare(b.resource) || a.action.localeCompare(b.action),
  );
  return apiSuccess(sorted, req);
}
