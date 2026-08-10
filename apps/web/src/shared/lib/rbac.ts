import type { Role, User } from "@anekasnack/types";

/** Normalisasi permissions role → array string `resource:action`. */
export function permissionStrings(role: Role | undefined): string[] {
  if (!role) return [];
  return role.permissions.map((p) => (typeof p === "string" ? p : `${p.resource}:${p.action}`));
}

/** Gate: apakah user punya izin (sumber gating menu/tombol). */
export function hasPermission(user: User | null | undefined, permission: string): boolean {
  if (!user) return false;
  return permissionStrings(user.role).includes(permission);
}

export function hasAnyPermission(user: User | null | undefined, permissions: string[]): boolean {
  return permissions.some((p) => hasPermission(user, p));
}
