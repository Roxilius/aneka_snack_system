package com.anekasnack.common.storage;

import java.time.Instant;

/**
 * Izin unggah berumur pendek untuk satu objek.
 *
 * @param uploadUrl URL ber-tanda-tangan untuk {@code PUT} isinya. TIDAK pernah disimpan di
 *                  database: ia mati dalam hitungan menit, sedangkan yang disimpan harus
 *                  bertahan selama dokumennya ada.
 * @param expiresAt kapan {@link #uploadUrl()} berhenti berlaku. Pemakai yang gagal
 *                  mengunggah sebelum itu meminta izin BARU — mencoba ulang URL yang sama
 *                  hanya menghasilkan penolakan tanda tangan yang terbaca seperti masalah
 *                  kredensial.
 */
public record SignedUpload(String uploadUrl, Instant expiresAt) {
}