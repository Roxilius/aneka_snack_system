/**
 * Turunan tampilan layar Peran & Izin (UC-O-14). MURNI — tanpa I/O, tanpa React —
 * supaya keputusannya bisa diuji, bukan diyakini lewat mata di browser.
 *
 * Yang paling perlu dikunci di sini: `PUT /roles/{id}/permissions` mengganti SELURUH
 * kumpulan, jadi izin yang tidak ikut di payload benar-benar DICABUT. Semua fungsi di
 * bawah berangkat dari daftar izin LENGKAP (`GET /permissions`), bukan dari izin yang
 * kebetulan dimiliki peran itu — draf yang hanya memuat sebagian akan menyimpan
 * pencabutan yang tak pernah diminta siapa pun.
 */
import type { PermissionGroupView, PermissionRowView, RolePermissionDraft } from "./types";
import { resourceLabel, roleLabel } from "./form";

/** Bentuk minimum satu izin — sengaja struktural, bukan terkunci ke tipe hasil parse. */
interface PermissionLike {
  id: string;
  resource: string;
  action: string;
  description?: string | null;
}

interface RoleLike {
  id: string;
  name: string;
  description?: string | null;
  permissions: PermissionLike[];
}

export const permissionKey = (permission: PermissionLike): string =>
  `${permission.resource}:${permission.action}`;

/**
 * Draf awal: SELURUH izin katalog, bernilai `true` bila peran ini memilikinya.
 *
 * Dicocokkan lewat `id`, bukan `resource:action`: id itulah yang dikirim balik saat
 * menyimpan, dan dua sumber pencocokan untuk satu baris pasti menyimpang suatu hari.
 */
export function initialDraft(
  allPermissions: readonly PermissionLike[],
  rolePermissions: readonly PermissionLike[],
): RolePermissionDraft {
  const owned = new Set(rolePermissions.map((p) => p.id));
  const draft: RolePermissionDraft = {};
  for (const permission of allPermissions) {
    draft[permission.id] = owned.has(permission.id);
  }
  return draft;
}

/**
 * Izin dikelompokkan per `resource`, urut sesuai balasan server (`resource, action`).
 *
 * Urutan grup mengikuti kemunculan pertama, bukan diurutkan ulang menurut label
 * Indonesianya: yang menentukan urutan adalah backend, dan layar yang mengurutkan sendiri
 * membuat dua tempat memutuskan hal yang sama.
 */
export function groupPermissions(
  allPermissions: readonly PermissionLike[],
): PermissionGroupView[] {
  const groups = new Map<string, PermissionGroupView>();
  for (const permission of allPermissions) {
    let group = groups.get(permission.resource);
    if (!group) {
      group = { resource: permission.resource, label: resourceLabel(permission.resource), rows: [] };
      groups.set(permission.resource, group);
    }
    group.rows.push(toRow(permission));
  }
  return [...groups.values()];
}

function toRow(permission: PermissionLike): PermissionRowView {
  return {
    id: permission.id,
    key: permissionKey(permission),
    resource: permission.resource,
    action: permission.action,
    // Deskripsi server yang kosong jatuh ke `action` — baris tanpa label sama sekali
    // adalah checkbox yang tak bisa dinilai siapa pun sebelum mencentangnya.
    label: permission.description?.trim() || permission.action,
  };
}

/** Peran → baris daftar. `permissionCount` dari panjang daftar server, bukan dihitung ulang. */
export function toRoleList(roles: readonly RoleLike[]) {
  return roles.map((role) => ({
    id: role.id,
    name: role.name,
    label: roleLabel(role.name),
    description: role.description ?? null,
    permissionCount: role.permissions.length,
  }));
}

/** Payload `PUT` — hanya izin yang tercentang. Urutan mengikuti katalog, bukan urutan klik. */
export function toPermissionIds(draft: RolePermissionDraft): string[] {
  return Object.entries(draft)
    .filter(([, checked]) => checked)
    .map(([id]) => id);
}

/**
 * Berapa centang yang berbeda dari keadaan tersimpan. Bar aksi menyebut ANGKA ini —
 * "ada perubahan" saja tidak memberi tahu owner apakah ia menambah satu izin atau tak
 * sengaja mengosongkan satu grup.
 */
export function countChanges(
  draft: RolePermissionDraft,
  original: RolePermissionDraft,
): number {
  const keys = new Set([...Object.keys(draft), ...Object.keys(original)]);
  let changed = 0;
  for (const key of keys) {
    if ((draft[key] ?? false) !== (original[key] ?? false)) changed++;
  }
  return changed;
}

/** Berapa izin aktif pada draf — angka yang dibaca owner sebelum menekan Simpan. */
export const countChecked = (draft: RolePermissionDraft): number =>
  Object.values(draft).filter(Boolean).length;
