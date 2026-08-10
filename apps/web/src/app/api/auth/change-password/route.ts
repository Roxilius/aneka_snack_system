import {
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
} from "@/shared/api/response";
import { deleteSessionsOfUser, passwordMatches, setPassword } from "@/server/mock-store";
import { currentSessionId, currentUser } from "@/app/api/_lib/session";
import { validatePassword } from "../../users/_validate";

/**
 * KLASTER MOCK. Meniru `POST /auth/change-password` (§4.1).
 *
 * Dijaga "sudah login" saja, BUKAN `user:manage`: setiap orang berhak mengganti
 * passwordnya sendiri. Password lama WAJIB cocok — tanpa itu, sesi yang dicuri bisa
 * mengunci pemilik aslinya keluar.
 */
export async function POST(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);

  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const errors: Record<string, string> = {};
  const currentPassword = typeof raw.currentPassword === "string" ? raw.currentPassword : "";
  if (!currentPassword) errors.currentPassword = "Password saat ini wajib diisi.";
  const newPassword = validatePassword(raw.newPassword, errors, "newPassword");
  if (Object.keys(errors).length) return apiValidationFailed("Validation failed", errors, req);

  if (!passwordMatches(user.id, currentPassword)) {
    // 401 `AUTH_INVALID_CREDENTIALS`, sama dengan login — satu kode untuk satu makna
    // ("kredensial yang Anda ketik tidak cocok"). Layar bercabang pada CODE ini untuk
    // menempelkan pesannya ke isian "Password saat ini".
    return apiUnauthorized("Password saat ini salah", "AUTH_INVALID_CREDENTIALS", req);
  }

  setPassword(user.id, newPassword);
  // Sesi LAIN dicabut, yang sedang dipakai dipertahankan: melempar pengguna ke halaman
  // login karena aksinya sendiri terbaca sebagai kegagalan.
  deleteSessionsOfUser(user.id, currentSessionId(req) ?? undefined);
  return apiSuccess(null, req);
}
