package com.anekasnack.platform.service.impl;

import com.anekasnack.common.idempotency.IdempotencyStore;
import com.anekasnack.platform.entity.IdempotencyKey;
import com.anekasnack.platform.repository.IdempotencyKeyRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

/**
 * Implementasi {@link IdempotencyStore} (snack-common) berbasis tabel
 * {@code idempotency_keys} — media penyimpanan & TTL adalah kebijakan
 * project (API_CONTRACT §3).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class IdempotencyServiceImpl implements IdempotencyStore {

    /** TTL 24 jam (API_CONTRACT §3.2). */
    private static final Duration TTL = Duration.ofHours(24);

    private final IdempotencyKeyRepository idempotencyKeyRepository;

    /**
     * Baris yang sudah lewat {@code expires_at} diperlakukan sebagai miss
     * (§3.2 poin 2) — pembersihan fisiknya diurus IdempotencyCleanupJob.
     */
    @Override
    @Transactional(readOnly = true)
    public Optional<CachedResponse> find(String key) {
        return idempotencyKeyRepository.findByKey(key)
                .filter(existing -> existing.getExpiresAt().isAfter(LocalDateTime.now()))
                .map(existing -> new CachedResponse(existing.getRequestHash(),
                        existing.getResponseStatus(), existing.getResponseBody()));
    }

    /** Menyimpan response sukses dengan {@code expires_at = NOW() + 24h}. */
    @Override
    @Transactional
    public void save(String key, UUID userId, String method, String path,
                     String requestHash, int responseStatus, String responseBody) {
        IdempotencyKey entity = new IdempotencyKey();
        entity.setKey(key);
        entity.setUserId(userId);
        entity.setMethod(method);
        entity.setPath(path);
        entity.setRequestHash(requestHash);
        entity.setResponseStatus(responseStatus);
        entity.setResponseBody(responseBody);
        entity.setExpiresAt(LocalDateTime.now().plus(TTL));
        try {
            idempotencyKeyRepository.save(entity);
        } catch (DataIntegrityViolationException e) {
            // Dua request konkuren dengan key sama: yang kalah kena UNIQUE(key).
            // Response-nya sudah terkirim ke klien, jadi kegagalan menyimpan
            // cache tidak boleh dijadikan error — cukup dicatat.
            log.warn("Key idempotency {} sudah tersimpan (request konkuren); cache dilewati", key);
        }
    }
}
