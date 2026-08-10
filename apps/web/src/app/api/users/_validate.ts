/**
 * KLASTER MOCK. Validasi body `/users` (§4.1) — pola `price-codes/_validate.ts`.
 *
 * Berkas `_`-prefix: bukan route, hanya penolong sesegmen. Route handler Next hanya
 * boleh mengekspor method HTTP, jadi penolong TIDAK boleh menumpang di `route.ts`.
 *
 * DUA bentuk terpisah, bukan satu yang dipakai bergantian seperti price code — karena
 * backend pun memakai record yang BERBEDA: `CreateUserRequest` punya `password` tapi
 * tidak punya `isActive`, `UpdateUserRequest` justru kebalikannya. Menyatukannya di sini
 * akan membuat mode mock menerima payload yang backend tolak (mis. `password` di PUT,
 * yang di backend nyata diabaikan diam-diam sehingga password tampak tersimpan padahal
 * tidak).
 */

/** Batas panjang kolom DDL `auth.users` (V002:33-45). */
export const MAX = { email: 120, fullName: 120, phone: 20 } as const;

/** `@Size(min = 6)` di `CreateUserRequest` & `ResetPasswordRequest`. */
export const PASSWORD_MIN = 6;

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** Sederhana dan sengaja begitu — `@Email` Jakarta pun tidak memverifikasi domain. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(raw: unknown, errors: Record<string, string>): string {
  const email = str(raw).toLowerCase();
  if (!email) errors.email = "Email wajib diisi.";
  else if (email.length > MAX.email) errors.email = `Maksimal ${MAX.email} karakter.`;
  else if (!EMAIL_PATTERN.test(email)) errors.email = "Format email tidak valid.";
  return email;
}

function validateFullName(raw: unknown, errors: Record<string, string>): string {
  const fullName = str(raw);
  if (!fullName) errors.fullName = "Nama lengkap wajib diisi.";
  else if (fullName.length > MAX.fullName) errors.fullName = `Maksimal ${MAX.fullName} karakter.`;
  return fullName;
}

function validatePhone(raw: unknown, errors: Record<string, string>): string | null {
  const phone = str(raw);
  if (phone.length > MAX.phone) errors.phone = `Maksimal ${MAX.phone} karakter.`;
  // Kosong = tidak dicatat, bukan string kosong: `phone` nullable di DDL.
  return phone || null;
}

function validateRoleId(raw: unknown, errors: Record<string, string>): string {
  const roleId = str(raw);
  if (!roleId) errors.roleId = "Peran wajib dipilih.";
  return roleId;
}

export function validatePassword(
  raw: unknown,
  errors: Record<string, string>,
  field = "password",
): string {
  // TIDAK di-trim: spasi adalah karakter yang sah di dalam password, dan memangkasnya
  // di sini berarti password yang tersimpan berbeda dari yang diketik pengguna.
  const password = typeof raw === "string" ? raw : "";
  if (!password) errors[field] = "Password wajib diisi.";
  else if (password.length < PASSWORD_MIN) {
    errors[field] = `Minimal ${PASSWORD_MIN} karakter.`;
  }
  return password;
}

// ── POST /users ──────────────────────────────────────────────────────────────
export interface CreateUserBody {
  email: string;
  password: string;
  fullName: string;
  phone: string | null;
  roleId: string;
}

export type CreateUserValidation =
  | { ok: true; body: CreateUserBody }
  | { ok: false; errors: Record<string, string> };

export function validateCreateUserBody(raw: Record<string, unknown>): CreateUserValidation {
  const errors: Record<string, string> = {};
  const email = validateEmail(raw.email, errors);
  const password = validatePassword(raw.password, errors);
  const fullName = validateFullName(raw.fullName, errors);
  const phone = validatePhone(raw.phone, errors);
  const roleId = validateRoleId(raw.roleId, errors);

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, body: { email, password, fullName, phone, roleId } };
}

// ── PUT /users/{id} ──────────────────────────────────────────────────────────
export interface UpdateUserBody {
  email: string;
  fullName: string;
  phone: string | null;
  roleId: string;
  isActive: boolean;
}

export type UpdateUserValidation =
  | { ok: true; body: UpdateUserBody }
  | { ok: false; errors: Record<string, string> };

export function validateUpdateUserBody(raw: Record<string, unknown>): UpdateUserValidation {
  const errors: Record<string, string> = {};
  const email = validateEmail(raw.email, errors);
  const fullName = validateFullName(raw.fullName, errors);
  const phone = validatePhone(raw.phone, errors);
  const roleId = validateRoleId(raw.roleId, errors);

  // `@NotNull Boolean` di backend: field yang HILANG ditolak, bukan dianggap `false` —
  // menganggapnya false akan menonaktifkan user hanya karena payloadnya tak lengkap.
  if (typeof raw.isActive !== "boolean") errors.isActive = "Status wajib dikirim.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, body: { email, fullName, phone, roleId, isActive: raw.isActive as boolean } };
}
