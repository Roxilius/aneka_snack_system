package com.anekasnack.platform.repository;

import com.anekasnack.platform.entity.IdempotencyKey;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

/**
 * Lookup by key saja (API_CONTRACT §3.2) — kolom {@code key} UNIQUE global,
 * tidak di-scope per user/path.
 */
public interface IdempotencyKeyRepository extends JpaRepository<IdempotencyKey, UUID> {

    Optional<IdempotencyKey> findByKey(String key);

    /**
     * Hapus baris kadaluwarsa (DB_SCHEMA §6.3) — memakai
     * {@code idx_idempotency_keys_expires_at}. Dipanggil IdempotencyCleanupJob.
     */
    long deleteByExpiresAtBefore(LocalDateTime cutoff);
}
