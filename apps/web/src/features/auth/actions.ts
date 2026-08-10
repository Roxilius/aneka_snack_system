"use server";

import { clearSession, forwardSessionCookie } from "./api/session";
import type { LoginActionResult, LoginFormValues } from "./types";
import { serverApiFetch, serverApiSend } from "@/server/server-client";
import { SESSION_COOKIE_NAME } from "./api/constants";
import { messageFor } from "@/shared/api/errors";
import { findSetCookie } from "@/shared/api/set-cookie";
import type { ApiResponse, LoginResult } from "@anekasnack/types";

/**
 * Login web (§5.2, platform WEB) — LAYER PERMANEN, dual-mode gated `API_BASE_URL`.
 * Jalur kode identik di kedua mode: POST `/api/auth/login`, backend/mock membalas
 * `Set-Cookie: asnack_sid=...` + body `{ user }` (tanpa token). BFF menangkap Set-Cookie
 * lalu meneruskannya ke browser. Transparent refresh ditangani server (web tak call /refresh).
 */

export async function loginAction(input: LoginFormValues): Promise<LoginActionResult> {
  const email = input.email?.trim();
  const password = input.password;
  if (!email || !password) return { ok: false, error: "Email dan password wajib diisi." };

  const res = await serverApiFetch("/api/auth/login", {
    method: "POST",
    body: { email, password, platform: "WEB", rememberMe: !!input.rememberMe },
  });
  const json = (await res.json()) as ApiResponse<LoginResult>;
  if (!json.success || !json.data) {
    return { ok: false, error: messageFor(json) };
  }

  // Parser murni + ber-test di shared/api/set-cookie (nama cookie disuntik dari sini).
  const cookie = findSetCookie(res.headers.getSetCookie?.() ?? [], SESSION_COOKIE_NAME);
  if (cookie) {
    await forwardSessionCookie(cookie.value, cookie.maxAge);
  }
  return { ok: true, role: String(json.data.user.role.name) };
}

export async function logoutAction(): Promise<void> {
  // Best-effort revoke server-side (mock/backend) sebelum cookie dihapus.
  try {
    await serverApiSend("/api/auth/logout", "POST");
  } catch {
    /* abaikan kegagalan jaringan — cookie tetap dihapus di bawah */
  }
  await clearSession();
}
