import { apiSuccess, apiUnauthorized } from "@/shared/api/response";
import { SESSION_COOKIE_NAME } from "@/features/auth/api/constants";
import { createSession, findUserByEmail, passwordMatches } from "@/server/mock-store";
import type { LoginResult } from "@anekasnack/types";

// KLASTER MOCK. Meniru §2.1 (WEB): validasi kredensial, set cookie sesi opaque
// `asnack_sid`, balas body `{ user }` TANPA token.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
    rememberMe?: boolean;
  };
  const user = body.email ? findUserByEmail(body.email) : undefined;
  /**
   * Password dibaca dari store, bukan dibandingkan dengan satu konstanta: sejak ada
   * layar Pengguna, password bisa BERBEDA per user (dibuat owner, di-reset, diganti
   * sendiri). Membandingkan dengan `MOCK_SEED_PASSWORD` membuat user baru gagal login
   * dan password lama tetap diterima setelah di-reset — dua hal yang justru paling
   * perlu bisa dicoba sebelum rilis.
   *
   * Akun NONAKTIF ditolak dengan pesan yang sama (`LoginServiceImpl` juga menyaring
   * `User::isActive` sebelum mencocokkan password) — agar tidak membocorkan keberadaan
   * akun lewat perbedaan pesan.
   */
  if (!user || user.isActive === false || !passwordMatches(user.id, body.password ?? "")) {
    return apiUnauthorized("Email atau password salah", "AUTH_INVALID_CREDENTIALS", req);
  }

  const data: LoginResult = { user };
  const res = apiSuccess(data, req);
  const sid = createSession(user.id);
  // rememberMe → cookie persisten (30 hari), else session cookie (umur browser).
  const maxAge = body.rememberMe ? `; Max-Age=${60 * 60 * 24 * 30}` : "";
  res.headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE_NAME}=${sid}; Path=/; HttpOnly; SameSite=Lax${maxAge}`,
  );
  return res;
}
