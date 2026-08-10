package com.anekasnack.master.service.cache;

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
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Cache Redis master data (pola {@code RolePermissionCache} snack-auth):
 * GET di-cache, setiap write meng-invalidasi. Dua lapis kunci:
 *
 * <ul>
 *   <li><b>Per-entity</b> — {@code master:product:{id}}, {@code master:outlet:{id}},
 *       {@code master:price:{outletId}:{productId}}: jalur baca lintas modul
 *       (OutletClient/ProductClient/PriceClient). Hasil kosong ikut di-cache
 *       (sentinel absen) agar fallback base_price tidak selalu menembus DB;
 *       write meng-{@link #evict} kunci terkait.</li>
 *   <li><b>List</b> — namespace versioning: kunci
 *       {@code master:{resource}:list:{ver}:{params}}. Write APA PUN cukup
 *       {@link #bumpVersion} (INCR {@code master:{resource}:ver}) sehingga
 *       seluruh kombinasi filter×page versi lama yatim dan mati oleh TTL —
 *       invalidasi O(1) tanpa SCAN.</li>
 * </ul>
 *
 * TTL {@value #TTL_MINUTES} menit menjadi jaring pengaman bila ada jalur
 * invalidasi yang terlewat.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class MasterDataCache {

    public static final String RES_PROVINCES = "provinces";
    public static final String RES_CATEGORIES = "categories";
    public static final String RES_PRODUCTS = "products";
    public static final String RES_OUTLETS = "outlets";
    /** Namespace daftar price code (§4.6) — ikut naik saat outlet berganti price code,
     *  karena {@code outletCount} di setiap barisnya berubah tanpa tabel harga disentuh. */
    public static final String RES_PRICES = "prices";
    public static final String RES_ROUTES = "routes";

    private static final String PREFIX = "master:";
    private static final String ABSENT = "__ABSENT__";
    private static final int TTL_MINUTES = 15;
    private static final Duration TTL = Duration.ofMinutes(TTL_MINUTES);

    private final StringRedisTemplate redis;
    private final ObjectMapper objectMapper;

    /** Circuit breaker semua akses + retry di invalidasi; fallback = loader DB. */
    private final RedisResilienceGuard guard = new RedisResilienceGuard("redis-master");

    public static String productKey(UUID productId) {
        return "product:" + productId;
    }

    public static String outletKey(UUID outletId) {
        return "outlet:" + outletId;
    }

    /**
     * Harga satu produk di dalam sebuah PRICE CODE — bukan lagi per (outlet, produk).
     *
     * <p>Kuncinya sengaja ikut pindah bersama modelnya. Dengan kunci lama
     * {@code price:{outletId}:{productId}}, satu perubahan isi price code membuat
     * harga basi di SEMUA outlet yang memakainya, dan tak ada cara murah menyebut
     * kunci-kunci itu satu per satu. Dikunci per price code, invalidasinya persis:
     * yang di-evict hanya produk yang benar-benar berubah.</p>
     *
     * <p>Pasangan outlet→price code TIDAK di-cache: ia satu lookup primary key, dan
     * membiarkannya selalu segar berarti mengganti price code sebuah outlet langsung
     * mengubah harga efektifnya (API_CONTRACT §4.6).</p>
     */
    public static String priceCodeItemKey(UUID priceCodeId, UUID productId) {
        return "pricecode:" + priceCodeId + ":" + productId;
    }

    /**
     * Baca per-entity: cache hit (termasuk hit "absen") tidak menyentuh DB;
     * miss memanggil {@code loader} lalu menyimpan hasilnya — kosong pun
     * disimpan sebagai sentinel (negative cache). Redis tidak tersedia →
     * fallback langsung ke DB (cache mempercepat, tidak boleh mematikan).
     */
    public <T> Optional<T> entity(String key, Class<T> type, Supplier<Optional<T>> loader) {
        String redisKey = PREFIX + key;
        String cached;
        try {
            cached = guard.execute(() -> redis.opsForValue().get(redisKey));
        } catch (RuntimeException e) {
            logFallback(redisKey, e);
            return loader.get();
        }
        if (cached != null) {
            return ABSENT.equals(cached)
                    ? Optional.empty()
                    : Optional.of(objectMapper.readValue(cached, type));
        }
        Optional<T> loaded = loader.get();
        trySet(redisKey, loaded.map(objectMapper::writeValueAsString).orElse(ABSENT));
        return loaded;
    }

    /** Hapus kunci per-entity — wajib dipanggil write yang mengubah entity itu. */
    public void evict(String key) {
        afterCommit("evict " + key, () -> redis.delete(PREFIX + key));
    }

    /**
     * Baca list: kunci menyertakan versi resource saat ini, sehingga hasil
     * yang tersimpan otomatis tidak terpakai begitu versi di-bump. Redis
     * tidak tersedia → fallback langsung ke DB.
     */
    public <T> T list(String resource, String params, TypeReference<T> type, Supplier<T> loader) {
        String cached;
        String key;
        try {
            // Satu eksekusi breaker utk dua baca (versi + isi) — satu catatan
            // sukses/gagal per pembacaan list.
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

    /**
     * Invalidasi seluruh list resource (dipanggil SETIAP write, termasuk
     * insert). Resource lain yang kontennya menumpang (mis. categoryName di
     * list products) ikut dioper di sini.
     */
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
     * Invalidasi ditunda sampai transaksi COMMIT: bila dijalankan di dalam
     * transaksi, request lain bisa mengisi ulang cache dengan data lama pada
     * jendela antara invalidasi dan commit (stale sampai TTL); bila rollback,
     * cache memang tidak perlu disentuh. Di luar transaksi → langsung jalan.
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

    /**
     * Gagal invalidasi (mis. Redis down) tidak boleh menggagalkan request
     * yang datanya SUDAH commit — cukup warn; TTL {@value #TTL_MINUTES} menit
     * menjadi batas maksimal data basi.
     */
    private void runSafely(String what, Runnable invalidation) {
        try {
            // Retry(breaker(...)): kegagalan transient saat invalidasi berarti
            // cache basi sampai TTL — satu percobaan ulang murah harganya.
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
