package com.anekasnack.platform.model;

import com.anekasnack.platform.client.PresignedUpload;

import java.util.List;

/**
 * Respons {@code POST /files/presign} (API_CONTRACT §17.1).
 *
 * @param uploads      satu izin per berkas, urut sesuai {@code contentTypes} yang diminta
 * @param maxSizeBytes batas ukuran per berkas. IKUT dikirim, walau yang menegakkannya adalah
 *                     klien sebelum meminta izin: batas yang ditulis ulang di layar akan
 *                     menyimpang dari batas server suatu hari, dan yang menanggungnya adalah
 *                     sales yang fotonya ditolak setelah perjalanan panjang mengunggah.
 */
public record PresignResponse(List<PresignedUpload> uploads, long maxSizeBytes) {
}
