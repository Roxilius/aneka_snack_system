package com.anekasnack.stock.service.cache;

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
import java.util.function.Supplier;

/**
 * Cache Redis baca stok (pola {@code MasterDataCache} snack-master), lapis
 * <b>list</b> saja: kunci {@code stock:{resource}:list:{ver}:{params}}. Setiap
 * write cukup {@link #bumpVersion} (INCR {@code stock:{resource}:ver}) sehingga
 * seluruh kombinasi filter×page versi lama yatim dan mati oleh TTL —
 * invalidasi O(1) tanpa SCAN.
 *
 * <p>Stok tidak memakai cache per-entity: nama produk untuk response diambil
 * batch dari {@code ProductClient} (yang sudah di-cache di master), jadi cache
 * di sini murni mempercepat baca list dan tidak boleh mematikan jalur baca —
 * Redis tak tersedia → fallback langsung ke loader DB.</p>
 *
 * <p>Invalidasi ditunda ke {@code afterCommit}: mencegah request lain mengisi
 * ulang cache dengan data pra-commit (pola master). TTL {@value #TTL_MINUTES}
 * menit jadi jaring pengaman.</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class StockDataCache {

    public static final String RES_BATCHES = "batches";
    public static final String RES_MOVEMENTS = "movements";
    public static final String RES_BALANCES = "balances";
    public static final String RES_OPNAMES = "opnames";

    private static final String PREFIX = "stock:";
    private static final int TTL_MINUTES = 15;
    private static final Duration TTL = Duration.ofMinutes(TTL_MINUTES);

    private final StringRedisTemplate redis;
    private final ObjectMapper objectMapper;

    /** Circuit breaker semua akses + retry di invalidasi; fallback = loader DB. */
    private final RedisResilienceGuard guard = new RedisResilienceGuard("redis-stock");

    /**
     * Baca list: kunci menyertakan versi resource saat ini, sehingga hasil
     * tersimpan otomatis tak terpakai begitu versi di-bump. Redis tak tersedia
     * → fallback langsung ke DB.
     */
    public <T> T list(String resource, String params, TypeReference<T> type, Supplier<T> loader) {
        String cached;
        String key;
        try {
            String[] keyAndValue = guard.execute(() -> {
                String k = PREFIX + resource + ":list:" + currentVersion(resource) + ":" + params;
                return new String[]{k, redis.opsForValue().get(k)};
            });
            key = keyAndValue[0];
            cached = keyAndValue[1];
        } catch (RuntimeException e) {
            logFallback(PREFIX + resource + ":list", e);
            return loader.get();
        }
        if (cached != null) {
            return objectMapper.readValue(cached, type);
        }
        T result = loader.get();
        trySet(key, objectMapper.writeValueAsString(result));
        return result;
    }

    /** Invalidasi seluruh list resource (dipanggil SETIAP write, termasuk insert). */
    public void bumpVersion(String... resources) {
        afterCommit("bump " + String.join(",", resources), () -> {
            for (String resource : resources) {
                Long ver = redis.opsForValue().increment(PREFIX + resource + ":ver");
                log.debug("Versi cache {} naik ke {}", resource, ver);
            }
        });
    }

    private long currentVersion(String resource) {
        String ver = redis.opsForValue().get(PREFIX + resource + ":ver");
        return ver == null ? 0 : Long.parseLong(ver);
    }

    /**
     * Invalidasi ditunda sampai COMMIT: di dalam transaksi request lain bisa
     * mengisi ulang cache dengan data lama pada jendela antara invalidasi dan
     * commit; bila rollback, cache memang tak perlu disentuh. Di luar transaksi
     * → langsung jalan.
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

    /** Gagal invalidasi (Redis down) tak boleh menggagalkan request yang sudah commit. */
    private void runSafely(String what, Runnable invalidation) {
        try {
            guard.executeWithRetry(invalidation);
        } catch (RuntimeException e) {
            log.warn("Invalidasi cache gagal ({}) — DB sudah commit, cache basi maksimal {} menit: {}",
                    what, TTL_MINUTES, e.getMessage());
        }
    }

    /** Gagal MENYIMPAN ke cache bukan alasan menggagalkan request — hasil DB tetap dikembalikan. */
    private void trySet(String key, String value) {
        try {
            guard.execute(() -> {
                redis.opsForValue().set(key, value, TTL);
                return null;
            });
        } catch (RuntimeException e) {
            logFallback(key, e);
        }
    }

    private void logFallback(String key, RuntimeException e) {
        log.warn("Redis tidak tersedia ({}) — fallback langsung ke DB: {}", key, e.getMessage());
    }
}
