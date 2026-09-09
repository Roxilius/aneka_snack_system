"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, SystemSetting } from "@anekasnack/types";
import type { FilePresignResponse } from "@anekasnack/contracts";
import { serverApiSend } from "@/server/server-client";
import { errorCodeOf, messageFor } from "@/shared/api/errors";

export type ActionResult =
  | { ok: true }
  | { ok: false; error: string; code?: string };

export type PresignResult =
  | { ok: true; uploadUrl: string; publicUrl: string; maxSizeBytes: number }
  | { ok: false; error: string };

function failureOf(res: ApiResponse<unknown>): ActionResult {
  return { ok: false, error: messageFor(res), code: errorCodeOf(res) };
}

/**
 * Simpan seluruh draf pengaturan sekali jalan (bulk `PUT /system-settings`).
 *
 * SATU permintaan, bukan satu per kunci: layar punya satu tombol Simpan, dan belasan
 * permintaan yang bisa gagal separuh meninggalkan form setengah-lama setengah-baru yang
 * tidak menunjukkan mana yang gagal. Backend menolak seluruhnya bila ada satu nilai yang
 * tidak sah, jadi keadaan separuh itu memang tidak pernah bisa terjadi.
 *
 * `fieldErrors` sengaja TIDAK dibawa: penolakan bulk datang sebagai satu pesan gabungan
 * yang sudah menyebut setiap kunci bermasalah beserta rentangnya. Memecahnya kembali
 * menjadi peta field berarti menebak-nebak format kalimat server, dan tebakan itu pecah
 * diam-diam begitu kalimatnya diperhalus.
 */
export async function saveSettingsAction(
  settings: { key: string; value: string }[],
): Promise<ActionResult> {
  if (settings.length === 0) return { ok: true };

  const res = await serverApiSend<SystemSetting[]>("/api/system-settings", "PUT", { settings });
  if (!res.success) return failureOf(res);

  revalidatePath("/owner/settings");
  return { ok: true };
}

/**
 * Terbitkan izin unggah logo (`POST /files/presign`, `kind: "BRANDING"`).
 *
 * **Berkasnya TIDAK lewat sini.** Action ini hanya menukar tipe berkas dengan sepasang URL;
 * browser lalu meng-`PUT` isinya LANGSUNG ke penyimpanan. Melewatkan gambar lewat Server
 * Action berarti seluruh isinya diserialisasi ke payload RSC, ditahan di memori server
 * Next.js, lalu dikirim ulang ke penyimpanan — tiga salinan untuk satu berkas, pada satu-
 * satunya jalur unggah yang bisa dihindari seluruhnya.
 *
 * `tripId` sengaja TIDAK dikirim: logo tidak lahir dari perjalanan mana pun, dan server
 * menolak `BRANDING` yang membawanya.
 */
export async function presignLogoAction(contentType: string): Promise<PresignResult> {
  const res = await serverApiSend<FilePresignResponse>("/api/files/presign", "POST", {
    kind: "BRANDING",
    contentTypes: [contentType],
  });
  if (!res.success) return { ok: false, error: messageFor(res) };

  const grant = res.data?.uploads?.[0];
  if (!grant) {
    // Bentuk yang seharusnya mustahil, tapi diam-diam menghasilkan `undefined.publicUrl`
    // di layar bila tidak disebut — dan pesan "cannot read property" bukan sesuatu yang
    // bisa ditindaklanjuti owner.
    return { ok: false, error: "Server tidak menerbitkan izin unggah. Coba lagi." };
  }
  return {
    ok: true,
    uploadUrl: grant.uploadUrl,
    publicUrl: grant.publicUrl,
    maxSizeBytes: res.data?.maxSizeBytes ?? 0,
  };
}
