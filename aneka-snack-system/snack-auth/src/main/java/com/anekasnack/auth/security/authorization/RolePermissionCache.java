package com.anekasnack.auth.security.authorization;

import com.anekasnack.auth.repository.RolePermissionRepository;
import com.anekasnack.auth.repository.UserRepository;
import com.anekasnack.common.redis.RedisResilienceGuard;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Sumber authority untuk {@code @PreAuthorize("hasAuthority('product:create')")},
 * dua grain cache Redis:
 *
 * <ul>
 *   <li><b>Per role</b> ({@code auth:role-perms:{roleName}}) — izin efektif
 *       {@code resource:action} dari tabel role_permissions (DB_SCHEMA §3.1).
 *       Hanya 3 role, cache nyaris selalu hit.</li>
 *   <li><b>Per user</b> ({@code auth:user-access:{userId}}) — role SAAT INI +
 *       status aktif. Dipakai JwtAuthenticationFilter agar ganti role /
 *       nonaktifkan / hapus user berlaku SEKETIKA pada token lama (claim
 *       {@code role} di JWT tidak lagi dipercaya untuk otorisasi — access
 *       token hidup 1 jam, terlalu lama untuk pencabutan). Di-evict
 *       {@link #evictUser} oleh UserService.</li>
 * </ul>
 *
 * <p>Izin sengaja TIDAK ditanam sebagai claim JWT; dengan cache ini,
 * pencabutan berlaku setelah evict atau paling lama {@value #TTL_MINUTES}
 * menit (TTL = jaring pengaman bila ada jalur evict yang terlewat).</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class RolePermissionCache {

    private static final String KEY_PREFIX = "auth:role-perms:";
    private static final String USER_KEY_PREFIX = "auth:user-access:";
    private static final int TTL_MINUTES = 15;
    private static final Duration TTL = Duration.ofMinutes(TTL_MINUTES);
    private static final TypeReference<List<String>> PERMISSION_LIST = new TypeReference<>() {
    };

    private final StringRedisTemplate redis;
    private final ObjectMapper objectMapper;
    private final RolePermissionRepository rolePermissionRepository;
    private final UserRepository userRepository;

    /** Circuit breaker semua akses + retry di evict; fallback = query DB. */
    private final RedisResilienceGuard guard = new RedisResilienceGuard("redis-auth");

    /** Potret akses user saat ini: role aktual (bukan claim JWT) + status aktif. */
    public record UserAccess(String role, boolean active) {
    }

    /**
     * Izin role; hasil DB di-cache. Role tanpa izin ikut di-cache (list kosong).
     * Redis tidak tersedia → fallback langsung ke DB: otorisasi Bearer JWT
     * tidak boleh ikut mati bersama cache (sesi web & refresh token tetap
     * butuh Redis karena datanya memang hanya di sana).
     */
    public List<String> permissionsOf(String roleName) {
        String key = KEY_PREFIX + roleName;
        String cached;
        try {
            cached = guard.execute(() -> redis.opsForValue().get(key));
        } catch (RuntimeException e) {
            log.warn("Redis tidak tersedia ({}) — izin role dibaca langsung dari DB: {}",
                    key, e.getMessage());
            return rolePermissionRepository.findPermissionStringsByRoleName(roleName);
        }
        if (cached != null) {
            return objectMapper.readValue(cached, PERMISSION_LIST);
        }
        List<String> permissions = rolePermissionRepository.findPermissionStringsByRoleName(roleName);
        trySet(key, objectMapper.writeValueAsString(permissions));
        log.debug("Izin role {} dimuat dari DB ({} izin) dan di-cache {} menit",
                roleName, permissions.size(), TTL_MINUTES);
        return permissions;
    }

    /**
     * Role & status aktif user SAAT INI — dipanggil filter tiap request
     * ber-token. Kosong = user tidak ada / ter-soft-delete. User yang tidak
     * ditemukan sengaja TIDAK di-cache negatif: hanya terjadi pada token
     * user terhapus (jarang, dan berumur maksimal sisa TTL token).
     */
    public Optional<UserAccess> accessOf(UUID userId) {
        String key = USER_KEY_PREFIX + userId;
        String cached;
        try {
            cached = guard.execute(() -> redis.opsForValue().get(key));
        } catch (RuntimeException e) {
            log.warn("Redis tidak tersedia ({}) — akses user dibaca langsung dari DB: {}",
                    key, e.getMessage());
            return loadAccess(userId);
        }
        if (cached != null) {
            return Optional.of(objectMapper.readValue(cached, UserAccess.class));
        }
        Optional<UserAccess> access = loadAccess(userId);
        access.ifPresent(value -> trySet(key, objectMapper.writeValueAsString(value)));
        return access;
    }

    /**
     * Wajib dipanggil setiap {@code role_permissions} berubah — tanpa ini,
     * perubahan izin baru terasa setelah TTL habis. Ditunda sampai transaksi
     * COMMIT (bila ada): evict pra-commit membuka jendela request lain
     * mengisi ulang cache dengan data lama. Gagal evict (Redis down) hanya
     * warn: TTL {@value #TTL_MINUTES} menit jadi batas maksimal basi.
     */
    public void evict(String roleName) {
        afterCommit("izin role " + roleName, () -> redis.delete(KEY_PREFIX + roleName));
    }

    /** Wajib dipanggil saat role/status/keberadaan user berubah (UserService). */
    public void evictUser(UUID userId) {
        afterCommit("akses user " + userId, () -> redis.delete(USER_KEY_PREFIX + userId));
    }

    private Optional<UserAccess> loadAccess(UUID userId) {
        return userRepository.findByIdWithRole(userId)
                .map(user -> new UserAccess(user.getRole().getName(), user.isActive()));
    }

    /**
     * Invalidasi ditunda sampai COMMIT (pola MasterDataCache snack-master);
     * di luar transaksi → langsung jalan. Rollback = cache memang tak perlu
     * disentuh.
     */
    private void afterCommit(String what, Runnable invalidation) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    runSafely(what, invalidation);
                }
            });
        } else {
            runSafely(what, invalidation);
        }
    }

    private void runSafely(String what, Runnable invalidation) {
        try {
            // Retry(breaker(...)): gagal evict = basi sampai TTL,
            // satu percobaan ulang murah harganya.
            guard.executeWithRetry(invalidation);
            log.info("Cache {} dihapus", what);
        } catch (RuntimeException e) {
            log.warn("Gagal menghapus cache {} — basi maksimal {} menit: {}",
                    what, TTL_MINUTES, e.getMessage());
        }
    }

    /** Gagal MENYIMPAN ke cache bukan alasan menggagalkan request. */
    private void trySet(String key, String value) {
        try {
            guard.execute(() -> {
                redis.opsForValue().set(key, value, TTL);
                return null;
            });
        } catch (RuntimeException e) {
            log.warn("Gagal menyimpan {} ke cache — request tetap dilayani: {}", key, e.getMessage());
        }
    }
}
