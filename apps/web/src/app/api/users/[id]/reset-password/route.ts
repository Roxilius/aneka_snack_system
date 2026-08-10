import { PERMISSIONS } from "@anekasnack/constants";
import {
  apiBadRequest,
  apiForbidden,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
} from "@/shared/api/response";
import { deleteSessionsOfUser, findUserById, setPassword } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { validatePassword } from "../../_validate";

/**
 * KLASTER MOCK. Meniru `POST /users/{id}/reset-password` (§4.1, `user:manage`).
 *
 * TANPA password lama — justru itu gunanya: owner memang tidak tahu password stafnya.
 * Yang menggantikan perlindungannya: owner dilarang mereset DIRINYA sendiri lewat sini.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const actor = currentUser(req);
  if (!actor) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(actor, PERMISSIONS.USER_MANAGE)) {
    return apiForbidden("Tidak punya izin user:manage", req);
  }

  const { id } = await ctx.params;
  if (id === actor.id) {
    return apiBadRequest(
      "Tidak bisa mereset password akun sendiri — pakai ganti password",
      "VALIDATION_FAILED",
      req,
    );
  }
  if (!findUserById(id)) return apiNotFound("User tidak ditemukan", req);

  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const errors: Record<string, string> = {};
  const newPassword = validatePassword(raw.newPassword, errors, "newPassword");
  if (Object.keys(errors).length) return apiValidationFailed("Validation failed", errors, req);

  setPassword(id, newPassword);
  // SELURUH sesi staf itu dicabut, tanpa pengecualian: password baru yang tidak memutus
  // akses lama tidak menyelesaikan apa pun, dan itulah yang dijanjikan dialog reset.
  deleteSessionsOfUser(id);
  return apiSuccess(null, req);
}
