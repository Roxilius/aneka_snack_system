import { PERMISSIONS } from "@anekasnack/constants";
import {
  apiBadRequest,
  apiConflict,
  apiForbidden,
  apiNoContent,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
} from "@/shared/api/response";
import {
  deleteUser,
  findUserById,
  roleSummaryOf,
  updateUserRow,
  userEmailTaken,
} from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { validateUpdateUserBody } from "../_validate";

// KLASTER MOCK. Meniru §4.1: PUT update (kini TERMASUK email) + DELETE soft-delete.
// Keduanya `user:manage`, dengan guard "tidak boleh menyentuh akun sendiri".

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const actor = currentUser(req);
  if (!actor) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(actor, PERMISSIONS.USER_MANAGE)) {
    return apiForbidden("Tidak punya izin user:manage", req);
  }

  const { id } = await ctx.params;
  const existing = findUserById(id);
  if (!existing) return apiNotFound("User tidak ditemukan", req);

  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const result = validateUpdateUserBody(raw);
  if (!result.ok) return apiValidationFailed("Validation failed", result.errors, req);

  const { email, fullName, phone, roleId, isActive } = result.body;

  // Guard `UserServiceImpl.update`. Layar sudah mematikan sakelarnya pada baris sendiri,
  // tapi penolakannya tetap ada di sini: dua sesi (atau permintaan langsung ke API)
  // membuatnya tetap mungkin terjadi.
  if (id === actor.id && !isActive) {
    return apiBadRequest("Tidak bisa menonaktifkan akun sendiri", "VALIDATION_FAILED", req);
  }

  // Keunikan diperiksa dengan MENGECUALIKAN dirinya sendiri — email user itu sendiri
  // tentu sudah ada di tabel, jadi tanpa pengecualian ini menyimpan form tanpa menyentuh
  // email pun akan ditolak 409 oleh dirinya sendiri.
  if (userEmailTaken(email, id)) {
    return apiConflict(`User dengan email '${email}' sudah ada`, req);
  }

  const role = roleSummaryOf(roleId);
  if (!role) return apiNotFound(`Role ${roleId} tidak ditemukan`, req);

  /**
   * `lastLoginAt` & `createdAt` TIDAK ikut: keduanya ditentukan server, dan menyimpan
   * form biasa tak boleh mengarang riwayat login.
   *
   * Sesi user ini juga TIDAK dicabut meski emailnya berubah — identitas sesi memakai
   * userId, dan `/auth/me` membaca ulang sehingga email baru langsung terlihat. Yang
   * berubah cuma: ia login memakai alamat BARU.
   */
  const updated = updateUserRow(id, { email, fullName, phone, role, isActive });
  if (!updated) return apiNotFound("User tidak ditemukan", req);
  return apiSuccess(updated, req);
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const actor = currentUser(req);
  if (!actor) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(actor, PERMISSIONS.USER_MANAGE)) {
    return apiForbidden("Tidak punya izin user:manage", req);
  }

  const { id } = await ctx.params;
  // Urutannya sengaja SEBELUM pencarian baris, sama dengan `UserServiceImpl.delete`:
  // menghapus akun sendiri ditolak apa pun keadaannya.
  if (id === actor.id) {
    return apiBadRequest("Tidak bisa menghapus akun sendiri", "VALIDATION_FAILED", req);
  }
  if (!findUserById(id)) return apiNotFound("User tidak ditemukan", req);

  // Soft delete: emailnya dicatat ke `deletedEmails` sehingga tidak bisa dipakai lagi
  // selamanya — berbeda dari kode outlet yang memang boleh didaur ulang.
  deleteUser(id);
  return apiNoContent(req);
}
