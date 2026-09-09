/**
 * HANYA view/form types — entity `Role`/`Permission` tetap di `@anekasnack/types` dan
 * hasil parse boundary-nya di `@anekasnack/contracts` (conventions.md §4.3).
 */

/** Satu baris di daftar peran. `label` sudah diterjemahkan; `name` tetap dibawa apa adanya. */
export interface RoleListView {
  id: string;
  name: string;
  label: string;
  description: string | null;
  permissionCount: number;
}

/** Satu izin yang bisa dicentang. */
export interface PermissionRowView {
  id: string;
  /** `resource:action` — bentuk yang sama dengan authority backend & `user.role.permissions`. */
  key: string;
  resource: string;
  action: string;
  /** Deskripsi dari SERVER; `action` jadi cadangan bila kolomnya null. */
  label: string;
}

/** Izin dikelompokkan per resource — kepala section di layar. */
export interface PermissionGroupView {
  resource: string;
  label: string;
  rows: PermissionRowView[];
}

/**
 * Draf centang. Kuncinya **permission id**, bukan `resource:action`, sebab itulah yang
 * dikirim `PUT /roles/{id}/permissions` — memakai kunci lain berarti menerjemahkan
 * balik saat menyimpan, dan terjemahan itu tempat izin bisa hilang tanpa gejala.
 */
export type RolePermissionDraft = Record<string, boolean>;
