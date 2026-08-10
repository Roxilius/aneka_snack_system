import { apiSuccess, apiUnauthorized } from "@/shared/api/response";
import { currentUser } from "@/app/api/_lib/session";

/**
 * KLASTER MOCK. Meniru §2.3: resolve cookie sesi → user + role.permissions (gating UI).
 *
 * Lewat `currentUser` (sid → userId → user), bukan `findUserById(sid)`: sid kini nilai
 * acak, dan yang lebih penting — data user dibaca ULANG di setiap permintaan, sama
 * seperti `MeService` backend. Itulah sebabnya mengubah email/peran seseorang langsung
 * terlihat di layarnya tanpa login ulang.
 */
export async function GET(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  return apiSuccess(user, req);
}
