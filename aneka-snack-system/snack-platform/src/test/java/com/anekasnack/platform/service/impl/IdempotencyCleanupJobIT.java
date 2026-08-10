package com.anekasnack.platform.service.impl;

import com.anekasnack.platform.testsupport.PostgresIT;
import com.anekasnack.platform.entity.IdempotencyKey;
import com.anekasnack.platform.repository.IdempotencyKeyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Cleanup harian di DB nyata — derived delete query hanya terbukti benar
 * terhadap pemetaan kolom sungguhan.
 */
class IdempotencyCleanupJobIT extends PostgresIT {

    @Autowired
    private IdempotencyCleanupJob idempotencyCleanupJob;

    @Autowired
    private IdempotencyKeyRepository idempotencyKeyRepository;

    @BeforeEach
    void bersihkanTabel() {
        idempotencyKeyRepository.deleteAll();
    }

    private String simpanKey(LocalDateTime expiresAt) {
        IdempotencyKey entity = new IdempotencyKey();
        String key = UUID.randomUUID().toString();
        entity.setKey(key);
        entity.setMethod("POST");
        entity.setPath("/api/quotations");
        entity.setRequestHash("hash");
        entity.setResponseStatus(201);
        entity.setResponseBody("{\"success\":true}");
        entity.setExpiresAt(expiresAt);
        idempotencyKeyRepository.save(entity);
        return key;
    }

    @Test
    void hanyaKeyKadaluwarsaYangDihapus() {
        String kadaluwarsa = simpanKey(LocalDateTime.now().minusHours(1));
        String masihHidup = simpanKey(LocalDateTime.now().plusHours(24));

        idempotencyCleanupJob.hapusKeyKadaluwarsa();

        assertThat(idempotencyKeyRepository.findByKey(kadaluwarsa)).isEmpty();
        assertThat(idempotencyKeyRepository.findByKey(masihHidup)).isPresent();
    }

    @Test
    void tabelTanpaKeyKadaluwarsaTidakBerubah() {
        String masihHidup = simpanKey(LocalDateTime.now().plusHours(24));

        idempotencyCleanupJob.hapusKeyKadaluwarsa();

        assertThat(idempotencyKeyRepository.findByKey(masihHidup)).isPresent();
    }
}
