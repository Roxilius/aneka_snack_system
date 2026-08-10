import { PERMISSIONS } from "@anekasnack/constants";
import { apiForbidden, apiSuccess, apiUnauthorized } from "@/shared/api/response";
import { listRoles } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";

/**
 * KLASTER MOCK. Meniru `GET /roles` (§4.2, `user:manage`).
 *
 * Balasannya **List polos, BUKAN paginated** — persis seperti `RoleController`. Membungkusnya
 * jadi `PageResponse` di sini akan membuat layar merakit paginasi yang tidak ada di backend,
 * lalu pecah begitu env diisi. Penyempitan untuk dropdown (`?search`) dilakukan di Server
 * Action yang membungkusnya jadi `ComboboxPage`.
 */
export async function GET(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.USER_MANAGE)) {
    return apiForbidden("Tidak punya izin user:manage", req);
  }
  return apiSuccess(listRoles(), req);
}
