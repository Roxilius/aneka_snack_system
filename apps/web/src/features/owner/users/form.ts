/**
 * Terjemahan form pengguna → payload backend. MURNI, jadi bisa diuji.
 *
 * Yang membedakannya dari form lain: SATU form melayani dua endpoint yang bentuknya
 * TIDAK sama (§4.1). `toCreateValues` dan `toUpdateValues` adalah tempat asimetri itu
 * ditegakkan — bukan di komponen, di mana ia hanya akan tampak sebagai isian yang
 * kebetulan disembunyikan.
 */
import type { User } from "@anekasnack/types";
import type {
  CreateUserSubmitValues,
  UpdateUserSubmitValues,
  UserFormValues,
} from "./types";

/** Batas panjang kolom DDL `auth.users` (V002:33-45), sama dengan @Size di request. */
export const FIELD_LIMITS = { email: 120, fullName: 120, phone: 20 } as const;

/** `@Size(min = 6)` di `CreateUserRequest`, `ResetPasswordRequest`, `ChangePasswordRequest`. */
export const PASSWORD_MIN = 6;

export function emptyUserForm(): UserFormValues {
  return {
    email: "",
    password: "",
    fullName: "",
    phone: "",
    roleId: "",
    // Mode Tambah tidak merender sakelar ini; nilainya cuma agar bentuk formnya utuh.
    isActive: true,
  };
}

export function userToForm(user: User): UserFormValues {
  return {
    email: user.email,
    // SELALU kosong: password tidak pernah dikirim backend (`UserResponse` tak punya
    // `passwordHash`), dan mengisinya dengan apa pun akan berbohong soal isi akun.
    password: "",
    fullName: user.fullName,
    // `null` dan `undefined` sama-sama jadi "" — bukan string "null" di dalam isian.
    phone: user.phone ?? "",
    roleId: user.role.id ?? "",
    // Backend mengirim `isActive` selalu; `?? true` hanya menjaga respons lama yang
    // belum menyertakannya agar tidak jatuh ke "nonaktif" karena field yang absen.
    isActive: user.isActive ?? true,
  };
}

/**
 * Email disimpan huruf KECIL: indeks uniknya `lower(email)`, jadi "Uda@x.com" dan
 * "uda@x.com" adalah akun yang SAMA bagi DB. Menyimpan apa adanya membuat daftar
 * menampilkan dua ejaan berbeda untuk satu alamat, dan pencarian gagal menemukannya.
 */
const normalizeEmail = (raw: string): string => raw.trim().toLowerCase();

export function toCreateValues(values: UserFormValues): CreateUserSubmitValues {
  const phone = values.phone.trim();
  return {
    email: normalizeEmail(values.email),
    // TIDAK di-trim: spasi karakter sah di dalam password, dan memangkasnya berarti
    // yang tersimpan berbeda dari yang diketik — user gagal login dengan password yang
    // ia yakin baru saja dibuatkan.
    password: values.password,
    fullName: values.fullName.trim(),
    // Kosong dikirim sebagai field yang HILANG, bukan string kosong: `""` lolos ke DB
    // sebagai nomor telepon bernama kosong, bukan "tidak dicatat".
    ...(phone ? { phone } : {}),
    roleId: values.roleId,
  };
}

export function toUpdateValues(values: UserFormValues): UpdateUserSubmitValues {
  const phone = values.phone.trim();
  return {
    email: normalizeEmail(values.email),
    fullName: values.fullName.trim(),
    ...(phone ? { phone } : {}),
    roleId: values.roleId,
    // `isActive` WAJIB dikirim (@NotNull Boolean): field yang hilang ditolak backend,
    // bukan dianggap `false`.
    isActive: values.isActive,
    // `password` sengaja TIDAK ada di sini — lihat komentar di `types.ts`.
  };
}

/** Nama peran → label Indonesia. Peran di luar tiga seed ditampilkan apa adanya. */
const ROLE_LABELS: Record<string, string> = {
  OWNER: "Owner",
  WAREHOUSE_STAFF: "Staf Gudang",
  SALES_STAFF: "Sales",
};

export const roleLabel = (name: string): string => ROLE_LABELS[name] ?? name;

/**
 * Apakah email BERUBAH — dipakai form untuk memunculkan peringatan konsekuensinya
 * (user login dengan alamat baru) hanya saat memang relevan.
 *
 * Case-insensitive, karena indeks uniknya `lower(email)`: mengubah huruf besar/kecil
 * saja bukan perubahan bagi backend, dan memperingatkannya akan menakut-nakuti owner
 * soal akibat yang tidak terjadi.
 */
export function emailChanged(before: string, after: string): boolean {
  return before.trim().toLowerCase() !== after.trim().toLowerCase();
}
