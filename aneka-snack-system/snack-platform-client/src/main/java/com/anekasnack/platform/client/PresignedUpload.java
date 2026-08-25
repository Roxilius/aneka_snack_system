package com.anekasnack.platform.client;

/**
 * Satu izin unggah berumur pendek (API_CONTRACT §17.1).
 *
 * @param uploadUrl URL ber-tanda-tangan untuk {@code PUT} berkasnya. Berumur pendek,
 *                  sekali pakai secara praktis, dan TIDAK pernah disimpan di database —
 *                  yang disimpan {@link #publicUrl()}.
 * @param publicUrl URL BACA permanen yang masuk ke kolom {@code photo_url}/
 *                  {@code evidence_url}. Ia yang dikirim balik klien di body dokumennya,
 *                  dan ia pula yang divalidasi server (kode {@code FILE_URL_INVALID}).
 *                  Sengaja permanen: URL yang kedaluwarsa akan mati DI DALAM cache SQLite
 *                  perangkat sales, tepat di keadaan yang paling membutuhkannya.
 * @param key       key objek relatif terhadap bucket, mis.
 *                  {@code foc/{tripId}/2026-08-21/{uuid}.jpg}. Ikut dikirim supaya klien
 *                  bisa menyebutkannya di log tanpa memotong-motong URL sendiri.
 * @param expiresAt kapan {@link #uploadUrl()} berhenti berlaku, ISO-8601 UTC. Klien yang
 *                  gagal mengunggah sebelum itu meminta izin BARU, bukan mencoba ulang URL
 *                  yang sama.
 */
public record PresignedUpload(
        String uploadUrl,
        String publicUrl,
        String key,
        String expiresAt
) {
}
