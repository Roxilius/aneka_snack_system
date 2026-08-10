package com.anekasnack.platform.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Cache response per X-Idempotency-Key (API_CONTRACT §3): request mutating
 * dengan key yang sama mengembalikan response tersimpan tanpa mengeksekusi
 * ulang business logic. TTL 24 jam, dibersihkan fn_cleanup_expired_tokens().
 */
@Entity
@Table(name = "idempotency_keys", schema = "platform")
@Getter
@Setter
@NoArgsConstructor
public class IdempotencyKey {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /** UUID v4 dari header X-Idempotency-Key. */
    @Column(name = "key", nullable = false, length = 36)
    private String key;

    /** FK lintas modul ke users(id) — UUID polos (PDD §2.4.2). */
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "method", nullable = false, length = 10)
    private String method;

    @Column(name = "path", nullable = false, length = 200)
    private String path;

    /** SHA-256 request body, untuk strict mode IDEMPOTENCY_BODY_MISMATCH. */
    @Column(name = "request_hash", length = 64)
    private String requestHash;

    @Column(name = "response_status", nullable = false)
    private Integer responseStatus;

    @Column(name = "response_body", nullable = false)
    private String responseBody;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;
}
