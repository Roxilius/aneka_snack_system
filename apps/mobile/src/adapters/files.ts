import { filePresignResponseSchema, type FileKind } from "@anekasnack/contracts";
import type { FilePort } from "@/src/core/ports";
import { apiFetch } from "@/src/services/http/client";
import { readFileBytes, deleteLocalPhotos, retainAsCache } from "@/src/services/files";

/**
 * Unggah berkas bukti ke object storage (§17, D10/J5).
 *
 * <b>Dua langkah, dan hanya yang pertama menyentuh backend.</b> Pertama minta izin unggah
 * (`POST /files/presign`) — isinya cuma URL. Kedua `PUT` berkasnya LANGSUNG ke penyimpanan.
 * Foto lapangan berukuran ratusan kilobyte; melewatkannya lewat backend berarti setiap
 * unggahan menahan memori server dan satu koneksi selama seluruh perjalanan datanya.
 *
 * <b>`fetch` polos, bukan `apiFetch`</b>, untuk langkah kedua: tujuannya bukan API kita,
 * balasannya tidak berbentuk `ApiResponse`, dan menyertakan header `Authorization` ke sana
 * berarti mengirim token kita kepada pihak yang tidak membutuhkannya.
 */
export const fileUploader: FilePort = {
  upload: async (uris, kind: FileKind, tripId) => {
    if (uris.length === 0) return [];

    const presigned = await apiFetch("/api/files/presign", filePresignResponseSchema, {
      method: "POST",
      body: {
        kind,
        tripId,
        // Seluruhnya JPEG: `capturePhoto` memang menghasilkan itu, dan menyebut tipe yang
        // tidak sesuai isi berkas akan ditolak penyimpanan saat PUT — tanda tangannya
        // mengikat `Content-Type`.
        contentTypes: uris.map(() => "image/jpeg"),
      },
    });
    console.log("[files] presign OK:", uris.length, "foto, kind:", kind, "tripId:", tripId);
    if (presigned.uploads.length !== uris.length) {
      throw new Error(
        `Server menerbitkan ${presigned.uploads.length} izin unggah untuk ${uris.length} foto.`,
      );
    }

    const publicUrls: string[] = [];
    // Berurutan, bukan Promise.all: sinyal lapangan tipis, dan mengunggah beberapa foto
    // sekaligus membuat semuanya melambat lalu gagal bersamaan. Yang sudah berhasil tetap
    // tersimpan di payload entri lewat pemanggilnya.
    for (const [index, uri] of uris.entries()) {
      const grant = presigned.uploads[index];
      if (!grant) throw new Error(`Izin unggah untuk foto ke-${index + 1} tidak ada.`);

      const bytes = await readFileBytes(uri);
      const response = await fetch(grant.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/jpeg" },
        body: bytes as unknown as BodyInit,
      });
      if (!response.ok) {
        console.error("[files] PUT gagal:", response.status, grant.uploadUrl);
        throw new Error(`Unggah foto gagal (${response.status}).`);
      }
      publicUrls.push(grant.publicUrl);
      console.log("[files] PUT OK:", grant.publicUrl);
    }
    return publicUrls;
  },

  discard: (uris) => {
    deleteLocalPhotos(uris);
  },

  retain: (entries) => {
    retainAsCache(entries);
  },
};
