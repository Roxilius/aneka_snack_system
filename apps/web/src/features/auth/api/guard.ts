import "server-only";
import { redirect } from "next/navigation";
import type { User } from "@anekasnack/types";
import { getSessionUser } from "./session";
import { hasPermission } from "@/shared/lib/rbac";

/**
 * Guard halaman (Server Component). Tanpa sesi → /login. LAYER PERMANEN.
 * Guard berbasis PERMISSION (bukan nama role) sesuai RBAC granular Aneka.
 */
export async function requireAuthPage(): Promise<User> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * Wajib memiliki permission; jika tidak → /403.
 *
 * SENGAJA bukan /login: user-nya sudah punya sesi yang sah, hanya kurang izin. Mengirimnya
 * ke /login memantul balik (halaman itu me-redirect ke "/" bila sesi ada) dan menyesatkan —
 * seolah kredensialnya bermasalah, padahal yang kurang adalah haknya.
 */
export async function requirePermissionPage(permission: string): Promise<User> {
  const user = await requireAuthPage();
  if (!hasPermission(user, permission)) redirect("/403");
  return user;
}

/** Versi non-redirect untuk API route handler (dipakai bila FE menambah route BFF khusus). */
export async function requirePermission(permission: string): Promise<User | null> {
  const user = await getSessionUser();
  if (!user || !hasPermission(user, permission)) return null;
  return user;
}
