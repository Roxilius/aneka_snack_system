"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, User } from "@anekasnack/types";
import { serverApiSend } from "@/server/server-client";
import { errorCodeOf, fieldErrorsOf, messageFor } from "@/shared/api/errors";
import { COMBOBOX_PAGE_SIZE, type ComboboxPage } from "@/shared/lib/combobox";
import { listRolesView } from "./api/views";
import { roleLabel, toCreateValues, toUpdateValues } from "./form";
import type { UserFormValues } from "./types";

/**
 * Hasil Server Action pengguna.
 *
 * `code` ikut dibawa — bukan hanya pesan — karena layar perlu MEMBEDAKAN beberapa
 * penolakan yang tampilannya harus berbeda: email bentrok (`DUPLICATE_RESOURCE`, 409)
 * menempel di isian email, password lama salah (`AUTH_INVALID_CREDENTIALS`, 401)
 * menempel di isian "Password saat ini", dan guard diri-sendiri (`VALIDATION_FAILED`,
 * 400) jadi banner. Mencocokkan string pesan untuk itu akan pecah begitu backend
 * memperhalus kalimatnya.
 */
export type ActionResult =
  | { ok: true; user?: User }
  | { ok: false; error: string; code?: string; fieldErrors?: Record<string, string> };

function failureOf(res: ApiResponse<unknown>): ActionResult {
  return {
    ok: false,
    error: messageFor(res),
    code: errorCodeOf(res),
    fieldErrors: fieldErrorsOf(res),
  };
}

function revalidate(): void {
  revalidatePath("/owner/users");
}

export async function createUserAction(values: UserFormValues): Promise<ActionResult> {
  const res = await serverApiSend<User>("/api/users", "POST", toCreateValues(values));
  if (!res.success) return failureOf(res);
  revalidate();
  return { ok: true, user: res.data ?? undefined };
}

export async function updateUserAction(
  id: string,
  values: UserFormValues,
): Promise<ActionResult> {
  const res = await serverApiSend<User>(`/api/users/${id}`, "PUT", toUpdateValues(values));
  if (!res.success) return failureOf(res);
  revalidate();
  return { ok: true, user: res.data ?? undefined };
}

export async function deleteUserAction(id: string): Promise<ActionResult> {
  const res = await serverApiSend<null>(`/api/users/${id}`, "DELETE");
  if (!res.success) return failureOf(res);
  revalidate();
  return { ok: true };
}

/**
 * Reset password STAF oleh owner — tanpa password lama, dan SELURUH sesi staf itu
 * dicabut. Backend menolak 400 bila `id` adalah pemanggilnya sendiri; layar tidak
 * menawarkannya pada baris "Anda", tapi penolakannya tetap ditangani (dua sesi).
 */
export async function resetPasswordAction(
  id: string,
  newPassword: string,
): Promise<ActionResult> {
  const res = await serverApiSend<null>(`/api/users/${id}/reset-password`, "POST", {
    newPassword,
  });
  if (!res.success) return failureOf(res);
  // Daftar tidak berubah isinya, tapi tetap disegarkan: bila kebijakan mendatang
  // menampilkan jejak reset di baris, ia sudah ikut terbawa.
  revalidate();
  return { ok: true };
}

/**
 * Ganti password DIRI SENDIRI. Password lama wajib — tanpa itu, sesi yang dicuri bisa
 * mengunci pemilik aslinya keluar. Sesi yang sedang dipakai sengaja dipertahankan
 * backend, jadi tidak ada logout setelah aksi ini.
 */
export async function changeMyPasswordAction(
  currentPassword: string,
  newPassword: string,
): Promise<ActionResult> {
  const res = await serverApiSend<null>("/api/auth/change-password", "POST", {
    currentPassword,
    newPassword,
  });
  if (!res.success) return failureOf(res);
  return { ok: true };
}

/**
 * Pemasok `fetcher` combobox peran (§4.2).
 *
 * `GET /roles` mengembalikan List POLOS, jadi penyaringan `?search` dan pemotongan
 * halaman dilakukan DI SINI — bukan dengan mengarang paginasi di endpoint yang tak
 * memilikinya. `total` tetap jumlah hasil saring seutuhnya supaya baris "persempit
 * pencarian" pada combobox berkata jujur.
 *
 * `COMBOBOX_PAGE_SIZE` diimpor dari `@/shared/lib/combobox` (modul MURNI), bukan dari
 * `@/shared/ui/combobox`: nilai yang diekspor modul `"use client"` tidak sampai utuh ke
 * Server Action. Bug itu pernah lolos ke layar dan baru terlihat saat popover dibuka.
 */
export async function searchRolesAction(search: string): Promise<ComboboxPage> {
  return rolesPage(search, (role) => role.id);
}

/**
 * Pemasok combobox FILTER peran di toolbar — `value` berupa NAMA peran, bukan id.
 *
 * Sengaja terpisah dari `searchRolesAction` meski isinya sama: `GET /users?role=`
 * mencocokkan `r.name` persis, sedangkan `POST/PUT /users` menerima `roleId`. Satu
 * pemasok untuk keduanya berarti salah satu jalur diam-diam mengirim nilai milik jalur
 * lain — filter tak pernah menemukan apa pun, atau penyimpanan ditolak 404.
 */
export async function searchRoleNamesAction(search: string): Promise<ComboboxPage> {
  return rolesPage(search, (role) => role.name);
}

async function rolesPage(
  search: string,
  valueOf: (role: { id: string; name: string }) => string,
): Promise<ComboboxPage> {
  const res = await listRolesView();
  // Daftar kosong saat gagal — dropdown yang tak bisa memuat sudah cukup jelas lewat
  // keadaan kosongnya, dan melempar di tengah ketikan akan menjatuhkan seluruh panel.
  if (!res.ok) return { options: [], total: 0 };

  const keyword = search.trim().toLowerCase();
  const matched = keyword
    ? res.data.filter(
        (r) =>
          roleLabel(r.name).toLowerCase().includes(keyword) ||
          r.name.toLowerCase().includes(keyword),
      )
    : res.data;

  return {
    options: matched.slice(0, COMBOBOX_PAGE_SIZE).map((r) => ({
      value: valueOf(r),
      // Label Indonesia; nama teknisnya jadi `hint` supaya owner yang membaca dokumen
      // (V002/V003, API_CONTRACT) tetap bisa mencocokkannya.
      label: roleLabel(r.name),
      hint: r.name,
    })),
    total: matched.length,
  };
}
