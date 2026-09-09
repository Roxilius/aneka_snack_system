import type { User } from "@anekasnack/types";
import { findUserById, userIdOfSession } from "@/server/mock-store";
import { hasPermission } from "@/shared/lib/rbac";
import { readSessionId } from "./cookies";

/**
 * KLASTER MOCK. Pengguna di balik sebuah request — pengganti `Authentication` Spring
 * selama `API_BASE_URL` kosong. BUKAN otorisasi frontend: begitu backend nyata dipakai,
 * seluruh `src/app/api/**` (termasuk berkas ini) mati dan Spring yang menjaga.
 *
 * Sid adalah nilai ACAK yang dipetakan ke userId di `mock-store` (padanan
 * `web:session:<sid>` di Redis), bukan userId itu sendiri seperti dulu. Perubahan itu
 * dibutuhkan layar Pengguna: mengganti/mereset password WAJIB mencabut sesi, dan sesi
 * yang wujudnya cuma "id user di dalam cookie" tidak bisa dicabut sama sekali —
 * konsekuensi yang dijanjikan dialog reset password baru akan teruji setelah rilis.
 *
 */
export function currentUser(req: Request): User | null {
  const sid = readSessionId(req);
  if (!sid) return null;
  const userId = userIdOfSession(sid);
  return userId ? (findUserById(userId) ?? null) : null;
}

/** Sid mentah — dipakai ganti password untuk MENGECUALIKAN sesi yang sedang dipakai. */
export function currentSessionId(req: Request): string | null {
  const sid = readSessionId(req);
  return sid && userIdOfSession(sid) ? sid : null;
}

/*
 * `isOwner` DICABUT 2 Sep 2026. Satu-satunya pemakainya adalah `POST /api/outlets`, yang
 * dulu menentukan status outlet dari PERAN pembuatnya; sejak persetujuan dihapus, outlet
 * selalu lahir ACTIVE dan tak ada lagi keputusan yang bergantung pada nama peran.
 */

/**
 * Delegasi ke `hasPermission` bersama, bukan `permissions.includes()`: `Role.permissions`
 * boleh berisi string ATAU objek `{resource, action}`, dan normalisasinya sudah ada di
 * satu tempat. Menulis ulang di sini berarti mode mock diam-diam menolak salah satu bentuk.
 */
export const can = (user: User | null, permission: string): boolean =>
  hasPermission(user, permission);
