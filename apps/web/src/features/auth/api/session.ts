import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import type { User } from "@anekasnack/types";
import { userSchema } from "@anekasnack/contracts";
import { serverApiGet } from "@/server/server-client";
import { SESSION_COOKIE_NAME } from "./constants";

/**
 * Sesi web — LAYER PERMANEN (tanpa mock). Cookie sesi opaque `asnack_sid` di-set oleh
 * backend/mock lewat `Set-Cookie`; BFF meneruskannya ke browser (lihat loginAction).
 * `getSessionUser()` SELALU lewat `/api/auth/me` (jalur kode identik di kedua mode —
 * mock self-host atau Spring Boot; yang berbeda cuma base URL). TTL cookie ditentukan
 * backend, tidak di-hardcode di FE.
 */

/**
 * Teruskan cookie sesi dari response login (backend/mock) ke browser. Value opaque,
 * atribut FE-standar (httpOnly, lax, secure di prod). `maxAge` dari backend bila ada.
 */
export async function forwardSessionCookie(value: string, maxAgeSeconds?: number): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(maxAgeSeconds ? { maxAge: maxAgeSeconds } : {}),
  });
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

/**
 * Resolusi user sesi, ter-dedup per request via React `cache()` — dipanggil di layout,
 * page (`requireRolePage`), dan tiap route data (`requireRole`) tapi cukup sekali/render.
 */
export const getSessionUser = cache(async (): Promise<User | null> => {
  // Guard cepat: tanpa cookie sesi, jangan round-trip.
  const hasCookie = (await cookies()).has(SESSION_COOKIE_NAME);
  if (!hasCookie) return null;
  // Divalidasi `userSchema` (@anekasnack/contracts): payload ini adalah SUMBER seluruh
  // gating RBAC (`role.permissions`), jadi ia yang paling tidak boleh dipercaya mentah.
  // Kegagalan apa pun → null: bagi guard, "tak bisa dipastikan" = "tidak ada sesi".
  const res = await serverApiGet<User>("/api/auth/me", userSchema);
  return res.ok ? res.data : null;
});

export { SESSION_COOKIE_NAME } from "./constants";
