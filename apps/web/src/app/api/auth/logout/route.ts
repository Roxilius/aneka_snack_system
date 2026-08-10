import { apiSuccess } from "@/shared/api/response";
import { SESSION_COOKIE_NAME } from "@/features/auth/api/constants";
import { deleteSession } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

// KLASTER MOCK. Meniru §2.4: hapus sesi server-side + clear cookie (Max-Age=0).
export async function POST(req: Request) {
  // Sesi benar-benar dibuang, bukan hanya cookie-nya: sid yang tertinggal di store
  // akan tetap sah bila cookie-nya pernah disalin — dan itu membuat "cabut sesi"
  // pada jalur ganti password ikut kehilangan artinya.
  const sid = readSessionId(req);
  if (sid) deleteSession(sid);

  const res = apiSuccess({ message: "Logout berhasil" }, req);
  res.headers.append("Set-Cookie", `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  return res;
}
