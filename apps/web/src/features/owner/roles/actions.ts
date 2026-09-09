"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse } from "@anekasnack/types";
import type { RoleDetailParsed } from "@anekasnack/contracts";
import { serverApiSend } from "@/server/server-client";
import { errorCodeOf, messageFor } from "@/shared/api/errors";

/**
 * Hasil Server Action layar Peran & Izin.
 *
 * `code` ikut dibawa — bukan hanya pesan — karena dua penolakan di jalur ini menuntut
 * langkah pemulihan yang berbeda: `ROLE_LOCKOUT_FORBIDDEN` (422) menyuruh owner memberi
 * `user:manage` ke peran lain lebih dulu, sedangkan `RESOURCE_NOT_FOUND` (404) berarti
 * katalog izin di layar sudah basi dan halamannya perlu dimuat ulang. Mencocokkan string
 * pesan untuk itu akan pecah begitu backend memperhalus kalimatnya.
 *
 * Tanpa `fieldErrors`: payload-nya satu larik id, dan tak ada satu pun isian yang bisa
 * disorot — penolakannya selalu tentang kumpulannya, bukan tentang sebuah baris.
 */
export type ActionResult =
  | { ok: true; role?: RoleDetailParsed }
  | { ok: false; error: string; code?: string };

function failureOf(res: ApiResponse<unknown>): ActionResult {
  return { ok: false, error: messageFor(res), code: errorCodeOf(res) };
}

/**
 * Mengganti SELURUH kumpulan izin sebuah peran (§4.2).
 *
 * Replace-penuh, bukan tambah/kurang: endpoint-nya memang begitu, dan itu yang membuat
 * tak ada keadaan setengah jadi bila satu permintaan gagal di tengah. Konsekuensinya
 * pemanggil WAJIB mengirim seluruh izin yang ingin dipertahankan.
 */
export async function saveRolePermissionsAction(
  roleId: string,
  permissionIds: string[],
): Promise<ActionResult> {
  const res = await serverApiSend<RoleDetailParsed>(
    `/api/roles/${roleId}/permissions`,
    "PUT",
    { permissionIds },
  );
  if (!res.success) return failureOf(res);
  /*
   * Daftar peran ikut disegarkan, bukan hanya halaman detailnya: jumlah izin per peran
   * dipajang di sana, dan daftar yang masih menyebut angka lama membuat penyimpanan yang
   * berhasil terbaca sebagai penyimpanan yang tidak terjadi.
   */
  revalidatePath("/owner/roles");
  revalidatePath(`/owner/roles/${roleId}`);
  return { ok: true, role: res.data ?? undefined };
}
