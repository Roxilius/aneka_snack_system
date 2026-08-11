import { apiForbidden, apiSuccess, apiUnauthorized } from "@/shared/api/response";
import { SESSION_COOKIE_NAME } from "@/features/auth/api/constants";
import { createSession, findUserByEmail, passwordMatches } from "@/server/mock-store";
import { isPlatformAllowedForRole } from "@anekasnack/constants";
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

  /**
   * Route ini SELALU platform WEB (`actions.ts` mengirim `platform: "WEB"`), jadi yang
   * diperiksa hanya rolenya. Sales bekerja di mobile: seluruh alurnya offline-first dan
   * web tidak punya navigasi untuk peran itu.
   *
   * SESUDAH kredensial, meniru urutan `LoginServiceImpl` — bila didahulukan, beda pesan
   * antara "password salah" dan "platform salah" berubah menjadi orakel yang membocorkan
   * role sebuah email.
   *
   * Dulu tanpa pemeriksaan ini sales berhasil membuat sesi lalu mendarat di `/403`:
   * sesi sah, layar kosong, tanpa satu pun kalimat yang menjelaskan ia salah aplikasi.
   */
  if (!isPlatformAllowedForRole(user.role.name, "WEB")) {
    return apiForbidden(
      "Role ini tidak dapat login dari platform tersebut",
      req,
      "AUTH_PLATFORM_NOT_ALLOWED",
    );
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
