package com.anekasnack.common.idempotency;

import java.util.Optional;
import java.util.UUID;

/**
 * Penyimpanan & pencarian response ter-cache per X-Idempotency-Key —
 * kontrak untuk {@link IdempotencyFilter}. Media penyimpanan (tabel DB,
 * Redis, dsb.) dan TTL adalah kebijakan project pemakai.
 */
public interface IdempotencyStore {

    /**
     * Response ter-cache yang masih hidup; entri kadaluwarsa diperlakukan
     * sebagai miss oleh implementasi.
     */
    Optional<CachedResponse> find(String key);

    /** Menyimpan response sukses (filter hanya memanggil untuk status 2xx). */
    void save(String key, UUID userId, String method, String path,
              String requestHash, int responseStatus, String responseBody);

    /** Potret response tersimpan yang dibutuhkan filter untuk replay & cek hash. */
    record CachedResponse(String requestHash, int responseStatus, String responseBody) {
    }
}
