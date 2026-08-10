package com.anekasnack.auth.security.authorization;

import com.anekasnack.auth.entity.Role;
import com.anekasnack.auth.entity.User;
import com.anekasnack.auth.repository.RolePermissionRepository;
import com.anekasnack.auth.repository.UserRepository;
import com.anekasnack.auth.security.authorization.RolePermissionCache.UserAccess;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import tools.jackson.databind.ObjectMapper;

import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RolePermissionCacheTest {

    private static final String KEY = "auth:role-perms:OWNER";
    private static final List<String> PERMISSIONS = List.of("outlet:approve", "product:create");

    private static final UUID USER_ID = UUID.fromString("550e8400-e29b-41d4-a716-446655440000");
    private static final String USER_KEY = "auth:user-access:" + USER_ID;

    @Mock
    private StringRedisTemplate redis;
    @Mock
    private ValueOperations<String, String> valueOps;
    @Mock
    private RolePermissionRepository rolePermissionRepository;
    @Mock
    private UserRepository userRepository;

    private RolePermissionCache cache;
    private ObjectMapper objectMapper;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        cache = new RolePermissionCache(redis, objectMapper, rolePermissionRepository, userRepository);
    }

    private User aktifUser(String roleName, boolean active) {
        Role role = new Role();
        role.setName(roleName);
        User user = new User();
        user.setId(USER_ID);
        user.setRole(role);
        user.setActive(active);
        return user;
    }

    /** evict() memakai redis.delete(), bukan opsForValue() — stub hanya di sini. */
    private void givenRedisValueOps() {
        when(redis.opsForValue()).thenReturn(valueOps);
    }

    @Test
    void cacheMissMembacaDbLaluMenyimpanKeRedis() {
        givenRedisValueOps();
        when(valueOps.get(KEY)).thenReturn(null);
        when(rolePermissionRepository.findPermissionStringsByRoleName("OWNER")).thenReturn(PERMISSIONS);

        assertThat(cache.permissionsOf("OWNER")).isEqualTo(PERMISSIONS);

        verify(valueOps).set(eq(KEY), eq(objectMapper.writeValueAsString(PERMISSIONS)),
                eq(Duration.ofMinutes(15)));
    }

    /** Inti optimasi: request berikutnya tidak boleh menyentuh database. */
    @Test
    void cacheHitTidakMenyentuhDatabase() {
        givenRedisValueOps();
        when(valueOps.get(KEY)).thenReturn(objectMapper.writeValueAsString(PERMISSIONS));

        assertThat(cache.permissionsOf("OWNER")).isEqualTo(PERMISSIONS);

        verify(rolePermissionRepository, never()).findPermissionStringsByRoleName(any());
        verify(valueOps, never()).set(any(), any(), any(Duration.class));
    }

    /** Role tanpa izin ikut di-cache, supaya tidak query DB berulang kali. */
    @Test
    void roleTanpaIzinTetapDiCache() {
        givenRedisValueOps();
        when(valueOps.get(KEY)).thenReturn(null);
        when(rolePermissionRepository.findPermissionStringsByRoleName("OWNER")).thenReturn(List.of());

        assertThat(cache.permissionsOf("OWNER")).isEmpty();

        verify(valueOps).set(eq(KEY), eq("[]"), eq(Duration.ofMinutes(15)));
    }

    @Test
    void evictMenghapusKeyRole() {
        cache.evict("OWNER");

        verify(redis).delete(KEY);
    }

    /** Breaker OPEN setelah 5 kegagalan — Redis tak disentuh, izin tetap dari DB. */
    @Test
    void breakerTerbukaSetelahRedisGagalBeruntun() {
        givenRedisValueOps();
        when(valueOps.get(KEY)).thenThrow(new IllegalStateException("redis down"));
        when(rolePermissionRepository.findPermissionStringsByRoleName("OWNER")).thenReturn(PERMISSIONS);

        for (int i = 0; i < 7; i++) {
            assertThat(cache.permissionsOf("OWNER")).isEqualTo(PERMISSIONS);
        }

        verify(valueOps, org.mockito.Mockito.times(5)).get(KEY); // sisanya ditolak breaker
        verify(rolePermissionRepository, org.mockito.Mockito.times(7))
                .findPermissionStringsByRoleName("OWNER");
    }

    /** Redis mati → izin dibaca langsung dari DB; otorisasi Bearer tetap hidup. */
    @Test
    void redisMatiFallbackLangsungKeDatabase() {
        givenRedisValueOps();
        when(valueOps.get(KEY)).thenThrow(new IllegalStateException("redis down"));
        when(rolePermissionRepository.findPermissionStringsByRoleName("OWNER")).thenReturn(PERMISSIONS);

        assertThat(cache.permissionsOf("OWNER")).isEqualTo(PERMISSIONS);
    }

    /** Gagal evict (Redis mati) tidak melempar — basi maksimal TTL. */
    @Test
    void evictGagalTidakMelemparkanException() {
        when(redis.delete(KEY)).thenThrow(new IllegalStateException("redis down"));

        org.assertj.core.api.Assertions.assertThatCode(() -> cache.evict("OWNER"))
                .doesNotThrowAnyException();
    }

    // ---------- accessOf: role & status user SAAT INI (bukan claim JWT) ----------

    @Test
    void accessOfMissMembacaDbLaluMenyimpanKeRedis() {
        givenRedisValueOps();
        when(valueOps.get(USER_KEY)).thenReturn(null);
        when(userRepository.findByIdWithRole(USER_ID))
                .thenReturn(Optional.of(aktifUser("SALES_STAFF", true)));

        assertThat(cache.accessOf(USER_ID)).contains(new UserAccess("SALES_STAFF", true));

        verify(valueOps).set(eq(USER_KEY),
                eq(objectMapper.writeValueAsString(new UserAccess("SALES_STAFF", true))),
                eq(Duration.ofMinutes(15)));
    }

    @Test
    void accessOfHitTidakMenyentuhDatabase() {
        givenRedisValueOps();
        when(valueOps.get(USER_KEY))
                .thenReturn(objectMapper.writeValueAsString(new UserAccess("OWNER", true)));

        assertThat(cache.accessOf(USER_ID)).contains(new UserAccess("OWNER", true));

        verify(userRepository, never()).findByIdWithRole(any());
    }

    /** User terhapus (soft delete) → kosong, dan TIDAK di-cache negatif. */
    @Test
    void accessOfUserTerhapusKosongTanpaCacheNegatif() {
        givenRedisValueOps();
        when(valueOps.get(USER_KEY)).thenReturn(null);
        when(userRepository.findByIdWithRole(USER_ID)).thenReturn(Optional.empty());

        assertThat(cache.accessOf(USER_ID)).isEmpty();

        verify(valueOps, never()).set(any(), any(), any(Duration.class));
    }

    @Test
    void accessOfRedisMatiFallbackLangsungKeDatabase() {
        givenRedisValueOps();
        when(valueOps.get(USER_KEY)).thenThrow(new IllegalStateException("redis down"));
        when(userRepository.findByIdWithRole(USER_ID))
                .thenReturn(Optional.of(aktifUser("OWNER", false)));

        assertThat(cache.accessOf(USER_ID)).contains(new UserAccess("OWNER", false));
    }

    @Test
    void evictUserMenghapusKeyUser() {
        cache.evictUser(USER_ID);

        verify(redis).delete(USER_KEY);
    }
}
