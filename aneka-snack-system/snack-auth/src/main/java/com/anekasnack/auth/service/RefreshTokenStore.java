package com.anekasnack.auth.service;

import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Penyimpanan refresh token di Redis (keputusan 15 Jul 2026 — menggantikan
 * tabel refresh_tokens PostgreSQL; TTL Redis menggantikan cleanup job V005):
 *
 * <ul>
 *   <li>{@code auth:refresh:{sha256}} → JSON metadata, TTL = refresh TTL.</li>
 *   <li>{@code auth:user-refresh:{userId}} → SET hash token aktif user,
 *       dipakai logout untuk revoke semua sesi (API_CONTRACT §2.4).</li>
 * </ul>
 *
 * Rotasi memakai GETDEL yang atomik: token yang sudah dipakai/di-revoke
 * otomatis tidak bisa dipakai ulang.
 */
@Component
@RequiredArgsConstructor
public class RefreshTokenStore {

    private static final String TOKEN_KEY_PREFIX = "auth:refresh:";
    private static final String USER_SET_PREFIX = "auth:user-refresh:";

    private final StringRedisTemplate redis;
    private final ObjectMapper objectMapper;

    /** Metadata sesi — padanan kolom user_agent/ip_address di DB_SCHEMA §3.1. */
    public record RefreshTokenData(UUID userId, String userAgent, String ipAddress, Instant createdAt) {
    }

    public void save(String tokenHash, RefreshTokenData data, Duration ttl) {
        redis.opsForValue().set(TOKEN_KEY_PREFIX + tokenHash, objectMapper.writeValueAsString(data), ttl);
        String userSetKey = USER_SET_PREFIX + data.userId();
        redis.opsForSet().add(userSetKey, tokenHash);
        redis.expire(userSetKey, ttl);
    }

    /**
     * Ambil sekaligus revoke (GETDEL) — inti refresh rotation.
     * Empty = token tidak dikenal, kadaluwarsa (TTL lewat), atau sudah dipakai.
     */
    public Optional<RefreshTokenData> consume(String tokenHash) {
        String json = redis.opsForValue().getAndDelete(TOKEN_KEY_PREFIX + tokenHash);
        if (json == null) {
            return Optional.empty();
        }
        RefreshTokenData data = objectMapper.readValue(json, RefreshTokenData.class);
        redis.opsForSet().remove(USER_SET_PREFIX + data.userId(), tokenHash);
        return Optional.of(data);
    }

    /** Revoke SEMUA refresh token milik user (logout, API_CONTRACT §2.4). */
    public void revokeAll(UUID userId) {
        String userSetKey = USER_SET_PREFIX + userId;
        Set<String> hashes = redis.opsForSet().members(userSetKey);
        if (hashes != null) {
            for (String hash : hashes) {
                redis.delete(TOKEN_KEY_PREFIX + hash);
            }
        }
        redis.delete(userSetKey);
    }
}
