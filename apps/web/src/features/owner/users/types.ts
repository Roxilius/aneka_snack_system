/**
 * HANYA view/form types — entity `User`/`Role`/`Permission` tetap di `@anekasnack/types`
 * (conventions.md §4.3).
 */

/**
 * Nilai form panel Tambah/Ubah pengguna. Semua string kecuali `isActive`: itulah yang
 * dikembalikan DOM.
 *
 * SATU bentuk untuk dua mode, tapi tidak semua field dikirim di keduanya — asimetrinya
 * ditegakkan `toCreateValues`/`toUpdateValues`, bukan oleh dua interface kembar yang
 * harus dijaga sejajar:
 *
 * | Field      | POST /users            | PUT /users/{id}          |
 * |------------|------------------------|--------------------------|
 * | `email`    | wajib                  | wajib                    |
 * | `password` | wajib, min 6           | TIDAK PERNAH ada (§4.1)  |
 * | `isActive` | tidak ada (lahir aktif)| wajib                    |
 *
 * `password` sengaja tidak menumpang mode Ubah meski endpoint gantinya sudah ada: ia
 * punya konsekuensi yang sama sekali berbeda (sesi user diputus) dan karena itu butuh
 * konfirmasinya sendiri. Isian password yang menerima ketikan lalu tidak mengirim apa
 * pun — atau yang diam-diam memutus sesi orang saat pengguna hanya ingin memperbaiki
 * nomor telepon — sama-sama berbohong kepada pemakainya.
 */
export interface UserFormValues {
  email: string;
  /** Hanya mode Tambah. Di mode Ubah isian ini tidak dirender sama sekali. */
  password: string;
  fullName: string;
  /** Kosong = tidak dicatat (`phone` nullable di DDL). */
  phone: string;
  roleId: string;
  /** Hanya mode Ubah. User baru selalu lahir aktif. */
  isActive: boolean;
}

/** Payload `POST /users` (`CreateUserRequest` backend). */
export interface CreateUserSubmitValues {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  roleId: string;
}

/** Payload `PUT /users/{id}` (`UpdateUserRequest` backend — kini termasuk `email`). */
export interface UpdateUserSubmitValues {
  email: string;
  fullName: string;
  phone?: string;
  roleId: string;
  isActive: boolean;
}

/** Nilai dialog "Ganti password saya" (`POST /auth/change-password`). */
export interface ChangePasswordFormValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

/** Nilai dialog "Reset password" (`POST /users/{id}/reset-password`). */
export interface ResetPasswordFormValues {
  newPassword: string;
  confirmPassword: string;
}

/**
 * Peran seperti yang dipakai layar ini.
 *
 * Penyempitan dari `Role` BASE yang `permissions`-nya sengaja heterogen
 * (`string[] | Permission[]`): jalur auth (`/auth/me`, login) mengirim array STRING
 * `resource:action`, sedangkan `/roles` mengirim array OBJEK. Layar ini menyentuh
 * KEDUANYA — daftar user membawa bentuk string, dropdown peran membawa bentuk objek.
 * Yang dibutuhkan dropdown hanyalah id + nama, jadi bentuk izinnya tidak ikut dibawa
 * ke komponen sama sekali dan tak ada kesempatan salah pakai.
 */
export interface RoleOptionView {
  id: string;
  name: string;
  description?: string | null;
  /** Jumlah izin — keterangan kecil di dropdown, bukan daftar izinnya. */
  permissionCount: number;
}
