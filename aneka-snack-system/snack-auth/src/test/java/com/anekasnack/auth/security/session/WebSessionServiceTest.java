package com.anekasnack.auth.security.session;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.SetOperations;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.time.Duration;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WebSessionServiceTest {

    @Mock
    private StringRedisTemplate redis;
    @Mock
    private ValueOperations<String, String> valueOps;
    @Mock
    private SetOperations<String, String> setOps;

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    private WebSessionService webSessionService;
    private WebSessionData data;

    @BeforeEach
    void setUp() {
        lenient().when(redis.opsForValue()).thenReturn(valueOps);
        lenient().when(redis.opsForSet()).thenReturn(setOps);
        webSessionService = new WebSessionService(redis, objectMapper);
        data = new WebSessionData(UUID.randomUUID(), "owner@anekasnack.com", "OWNER",
                "access-jwt", "refresh-raw", false, "127.0.0.1", "JUnit",
                System.currentTimeMillis());
    }

    @Test
    void createSessionMenyimpanJsonDenganTtlDanSidAcak() {
        String sid = webSessionService.createSession(data, Duration.ofDays(30));

        // 32 byte SecureRandom → 43 char Base64URL tanpa padding
        assertThat(sid).hasSize(43).doesNotContain("+", "/", "=");
        ArgumentCaptor<String> jsonCaptor = ArgumentCaptor.forClass(String.class);
        verify(valueOps).set(eq("web:session:" + sid), jsonCaptor.capture(), eq(Duration.ofDays(30)));
        WebSessionData saved = objectMapper.readValue(jsonCaptor.getValue(), WebSessionData.class);
        assertThat(saved).isEqualTo(data);
    }

    @Test
    void getSessionMemulihkanData() {
        when(valueOps.get("web:session:sid-1")).thenReturn(objectMapper.writeValueAsString(data));

        assertThat(webSessionService.getSession("sid-1")).contains(data);
    }

    @Test
    void getSessionTidakDikenalKosong() {
        when(valueOps.get("web:session:sid-x")).thenReturn(null);

        assertThat(webSessionService.getSession("sid-x")).isEmpty();
    }

    @Test
    void updateTokensMenggantiTokenDanMempertahankanSisaTtl() {
        when(valueOps.get("web:session:sid-1")).thenReturn(objectMapper.writeValueAsString(data));
        when(redis.getExpire("web:session:sid-1", TimeUnit.SECONDS)).thenReturn(1000L);

        webSessionService.updateTokens("sid-1", "access-baru", "refresh-baru");

        ArgumentCaptor<String> jsonCaptor = ArgumentCaptor.forClass(String.class);
        verify(valueOps).set(eq("web:session:sid-1"), jsonCaptor.capture(),
                eq(Duration.ofSeconds(1000)));
        WebSessionData updated = objectMapper.readValue(jsonCaptor.getValue(), WebSessionData.class);
        assertThat(updated.accessToken()).isEqualTo("access-baru");
        assertThat(updated.refreshToken()).isEqualTo("refresh-baru");
        assertThat(updated.userId()).isEqualTo(data.userId()); // metadata lain utuh
    }

    @Test
    void refreshLockHanyaUntukSatuPemenang() {
        when(valueOps.setIfAbsent(eq("web:session:lock:sid-1"), anyString(), eq(Duration.ofSeconds(10))))
                .thenReturn(true, false);

        assertThat(webSessionService.acquireRefreshLock("sid-1")).isTrue();
        assertThat(webSessionService.acquireRefreshLock("sid-1")).isFalse();
    }

    @Test
    void createSessionMendaftarkanSidKeIndeksPerUser() {
        String sid = webSessionService.createSession(data, Duration.ofDays(30));

        // Tanpa indeks ini, "cabut semua sesi milik userId" hanya bisa dilakukan dengan
        // memindai seluruh Redis — harga yang tak boleh dibayar di jalur permintaan.
        verify(setOps).add("web:user-sessions:" + data.userId(), sid);
        verify(redis).expire("web:user-sessions:" + data.userId(), Duration.ofDays(30));
    }

    @Test
    void deleteSessionMenghapusKeyDanMembersihkanIndeks() {
        when(valueOps.get("web:session:sid-1")).thenReturn(objectMapper.writeValueAsString(data));

        webSessionService.deleteSession("sid-1");

        verify(redis).delete("web:session:sid-1");
        // Tanpa ini sid-nya tertinggal sebagai anggota yatim di indeks per-user.
        verify(setOps).remove("web:user-sessions:" + data.userId(), "sid-1");
    }

    @Test
    void deleteAllForUserMempertahankanSidYangSedangDipakai() {
        UUID userId = data.userId();
        when(setOps.members("web:user-sessions:" + userId))
                .thenReturn(new LinkedHashSet<>(List.of("sid-lama", "sid-berjalan")));

        webSessionService.deleteAllForUser(userId, "sid-berjalan");

        verify(redis).delete("web:session:sid-lama");
        verify(setOps).remove("web:user-sessions:" + userId, "sid-lama");
        // Pengguna tidak boleh terlempar keluar oleh aksinya sendiri.
        verify(redis, never()).delete("web:session:sid-berjalan");
    }

    @Test
    void deleteAllForUserTanpaPengecualianMencabutSemuanya() {
        UUID userId = data.userId();
        when(setOps.members("web:user-sessions:" + userId))
                .thenReturn(new LinkedHashSet<>(List.of("sid-a", "sid-b")));

        // Reset oleh owner: tidak ada sesi yang layak diselamatkan.
        webSessionService.deleteAllForUser(userId, null);

        verify(redis).delete("web:session:sid-a");
        verify(redis).delete("web:session:sid-b");
    }
}
