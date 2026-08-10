package com.anekasnack.auth.security.session;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

/**
 * Opaque session web di Redis — port pola WebSessionService Haos-Ek
 * ({@code common.security.session}; di monolith ini ditempatkan sebagai
 * package {@code auth.security.session} karena modul common dilarang
 * PDD §2.4.1):
 * <ul>
 *   <li>{@code web:session:<sid>} → JSON {@link WebSessionData}, TTL = umur
 *       refresh token; sid = 32 byte SecureRandom Base64URL.</li>
 *   <li>{@code web:session:lock:<sid>} → lock single-flight (SET NX) agar
 *       hanya satu request yang merotasi refresh token.</li>
 *   <li>{@code web:user-sessions:<userId>} → SET sid milik satu user, dipakai
 *       {@link #deleteAllForUser} saat password diganti/di-reset (API_CONTRACT
 *       §4.1). Indeks ini ditambahkan 10 Agu 2026: sesi hanya ter-index per sid,
 *       jadi "cabut semua sesi milik userId" sebelumnya mustahil tanpa memindai
 *       seluruh Redis — dan memindai Redis di jalur permintaan adalah harga yang
 *       tidak boleh dibayar demi satu aksi.</li>
 * </ul>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class WebSessionService {

    private static final String SESSION_PREFIX = "web:session:";
    private static final String LOCK_PREFIX = "web:session:lock:";
    private static final String USER_SESSIONS_PREFIX = "web:user-sessions:";
    private static final int SID_BYTES = 32;
    private static final Duration LOCK_TTL = Duration.ofSeconds(10);

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();

    private final StringRedisTemplate redis;
    private final ObjectMapper objectMapper;

    public String createSession(WebSessionData data, Duration ttl) {
        String sid = generateSid();
        redis.opsForValue().set(SESSION_PREFIX + sid, objectMapper.writeValueAsString(data), ttl);
        // Daftarkan ke indeks per-user. TTL SET disegarkan tiap login supaya ia tidak
        // kadaluwarsa lebih dulu daripada sesi terbaru yang ada di dalamnya.
        String userSetKey = USER_SESSIONS_PREFIX + data.userId();
        redis.opsForSet().add(userSetKey, sid);
        redis.expire(userSetKey, ttl);
        log.debug("Sesi web dibuat untuk user {}", data.userId());
        return sid;
    }

    public Optional<WebSessionData> getSession(String sid) {
        String json = redis.opsForValue().get(SESSION_PREFIX + sid);
        return json == null ? Optional.empty()
                : Optional.of(objectMapper.readValue(json, WebSessionData.class));
    }

    /** Ganti pasangan token pada sesi sambil mempertahankan sisa TTL. */
    public void updateTokens(String sid, String newAccessToken, String newRefreshToken) {
        String key = SESSION_PREFIX + sid;
        String json = redis.opsForValue().get(key);
        if (json == null) {
            return;
        }
        WebSessionData updated = objectMapper.readValue(json, WebSessionData.class)
                .withTokens(newAccessToken, newRefreshToken);
        Long remainingSeconds = redis.getExpire(key, TimeUnit.SECONDS);
        if (remainingSeconds != null && remainingSeconds > 0) {
            redis.opsForValue().set(key, objectMapper.writeValueAsString(updated),
                    Duration.ofSeconds(remainingSeconds));
        }
    }

    public void deleteSession(String sid) {
        // Sesi dibaca DULU untuk tahu pemiliknya: tanpa itu sid-nya tertinggal sebagai
        // anggota yatim di `web:user-sessions:<userId>` dan indeksnya perlahan berisi
        // sid yang sudah tidak ada.
        getSession(sid).ifPresent(data ->
                redis.opsForSet().remove(USER_SESSIONS_PREFIX + data.userId(), sid));
        redis.delete(SESSION_PREFIX + sid);
    }

    /**
     * Cabut SELURUH sesi web milik satu user — dipakai saat password diganti/di-reset
     * (API_CONTRACT §4.1). Berbeda dari ganti email yang sengaja TIDAK mencabut apa pun:
     * di sini pencabutan itulah yang biasanya jadi alasan penggantiannya.
     *
     * @param exceptSid sid yang DIPERTAHANKAN — dipakai saat user mengganti passwordnya
     *                  sendiri, supaya ia tidak terlempar keluar oleh aksinya sendiri.
     *                  {@code null} berarti cabut semuanya (reset oleh owner).
     */
    public void deleteAllForUser(UUID userId, String exceptSid) {
        String userSetKey = USER_SESSIONS_PREFIX + userId;
        Set<String> sids = redis.opsForSet().members(userSetKey);
        if (sids != null) {
            for (String sid : sids) {
                if (sid.equals(exceptSid)) {
                    continue;
                }
                redis.delete(SESSION_PREFIX + sid);
                redis.opsForSet().remove(userSetKey, sid);
            }
        }
        /*
         * Sesi yang dibuat SEBELUM indeks ini ada tidak akan ketemu di sini. Bukan
         * kebocoran permanen: TTL-nya = umur refresh token (30 hari) sehingga ia mati
         * sendiri, dan refresh token-nya sudah di-revoke oleh pemanggil sehingga sesi
         * itu tak bisa diperpanjang saat access token-nya (1 jam) habis.
         */
        log.info("Sesi web user {} dicabut (kecuali sid berjalan: {})", userId, exceptSid != null);
    }

    /** SET NX — true bila request ini pemegang lock refresh. */
    public boolean acquireRefreshLock(String sid) {
        return Boolean.TRUE.equals(
                redis.opsForValue().setIfAbsent(LOCK_PREFIX + sid, "1", LOCK_TTL));
    }

    public void releaseRefreshLock(String sid) {
        redis.delete(LOCK_PREFIX + sid);
    }

    private String generateSid() {
        byte[] bytes = new byte[SID_BYTES];
        RANDOM.nextBytes(bytes);
        return B64.encodeToString(bytes);
    }
}
