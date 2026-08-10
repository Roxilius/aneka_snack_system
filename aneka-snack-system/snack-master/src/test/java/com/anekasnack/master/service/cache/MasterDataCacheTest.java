package com.anekasnack.master.service.cache;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MasterDataCacheTest {

    private static final TypeReference<List<String>> LIST_TYPE = new TypeReference<>() {
    };
    private static final Duration TTL = Duration.ofMinutes(15);

    @Mock
    private StringRedisTemplate redis;
    @Mock
    private ValueOperations<String, String> valueOps;

    private MasterDataCache cache;
    private ObjectMapper objectMapper;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        cache = new MasterDataCache(redis, objectMapper);
    }

    private void givenRedisValueOps() {
        when(redis.opsForValue()).thenReturn(valueOps);
    }

    @Test
    void entityMissMemanggilLoaderLaluMenyimpan() {
        givenRedisValueOps();
        UUID id = UUID.randomUUID();
        String key = "master:" + MasterDataCache.productKey(id);
        when(valueOps.get(key)).thenReturn(null);

        Optional<Long> result = cache.entity(MasterDataCache.productKey(id), Long.class,
                () -> Optional.of(12000L));

        assertThat(result).contains(12000L);
        verify(valueOps).set(eq(key), eq("12000"), eq(TTL));
    }

    /** Inti optimasi: hit tidak memanggil loader (tidak menyentuh DB). */
    @Test
    void entityHitTidakMemanggilLoader() {
        givenRedisValueOps();
        UUID id = UUID.randomUUID();
        when(valueOps.get("master:" + MasterDataCache.productKey(id))).thenReturn("15000");

        Optional<Long> result = cache.entity(MasterDataCache.productKey(id), Long.class,
                () -> {
                    throw new AssertionError("loader tidak boleh dipanggil saat hit");
                });

        assertThat(result).contains(15000L);
    }

    /** Negative cache: hasil kosong disimpan sentinel dan hit berikutnya tetap kosong. */
    @Test
    void entityKosongDiCacheSebagaiSentinelAbsen() {
        givenRedisValueOps();
        UUID priceCodeId = UUID.randomUUID();
        UUID productId = UUID.randomUUID();
        String key = "master:" + MasterDataCache.priceCodeItemKey(priceCodeId, productId);
        when(valueOps.get(key)).thenReturn(null);

        assertThat(cache.entity(MasterDataCache.priceCodeItemKey(priceCodeId, productId), Long.class,
                Optional::empty)).isEmpty();
        verify(valueOps).set(eq(key), eq("__ABSENT__"), eq(TTL));

        when(valueOps.get(key)).thenReturn("__ABSENT__");
        assertThat(cache.entity(MasterDataCache.priceCodeItemKey(priceCodeId, productId), Long.class,
                () -> {
                    throw new AssertionError("loader tidak boleh dipanggil saat hit absen");
                })).isEmpty();
    }

    @Test
    void evictMenghapusKunci() {
        UUID id = UUID.randomUUID();
        cache.evict(MasterDataCache.outletKey(id));

        verify(redis).delete("master:outlet:" + id);
    }

    @Test
    void listMissMenyimpanDenganVersiSaatIni() {
        givenRedisValueOps();
        when(valueOps.get("master:products:ver")).thenReturn("7");
        String key = "master:products:list:7:p";
        when(valueOps.get(key)).thenReturn(null);

        List<String> result = cache.list("products", "p", LIST_TYPE, () -> List.of("a", "b"));

        assertThat(result).containsExactly("a", "b");
        verify(valueOps).set(eq(key), eq("[\"a\",\"b\"]"), eq(TTL));
    }

    @Test
    void listHitTidakMemanggilLoader() {
        givenRedisValueOps();
        when(valueOps.get("master:products:ver")).thenReturn(null); // versi awal 0
        when(valueOps.get("master:products:list:0:p")).thenReturn("[\"cached\"]");

        List<String> result = cache.list("products", "p", LIST_TYPE, () -> {
            throw new AssertionError("loader tidak boleh dipanggil saat hit");
        });

        assertThat(result).containsExactly("cached");
        verify(valueOps, never()).set(anyString(), anyString(), any(Duration.class));
    }

    /**
     * Di dalam transaksi aktif, invalidasi DITUNDA sampai after-commit —
     * request lain tidak sempat meng-cache ulang data lama pra-commit, dan
     * rollback tidak menyentuh cache sama sekali.
     */
    @Test
    void invalidasiDitundaSampaiAfterCommitSaatTransaksiAktif() {
        TransactionSynchronizationManager.initSynchronization();
        try {
            UUID id = UUID.randomUUID();
            cache.evict(MasterDataCache.outletKey(id));
            cache.bumpVersion("outlets");

            verify(redis, never()).delete(anyString());
            verify(redis, never()).opsForValue();

            givenRedisValueOps();
            TransactionSynchronizationManager.getSynchronizations()
                    .forEach(TransactionSynchronization::afterCommit);

            verify(redis).delete("master:outlet:" + id);
            verify(valueOps).increment("master:outlets:ver");
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    /** Redis mati saat invalidasi: DB sudah commit — request tidak boleh ikut gagal. */
    @Test
    void invalidasiGagalTidakMenggagalkanRequest() {
        when(redis.delete(anyString())).thenThrow(new IllegalStateException("redis down"));

        org.assertj.core.api.Assertions.assertThatCode(
                        () -> cache.evict(MasterDataCache.outletKey(UUID.randomUUID())))
                .doesNotThrowAnyException();
    }

    /**
     * Circuit breaker: setelah 5 kegagalan beruntun (minimumNumberOfCalls)
     * breaker OPEN — panggilan berikutnya tidak menyentuh Redis sama sekali,
     * langsung fallback ke DB tanpa membayar timeout.
     */
    @Test
    void breakerTerbukaSetelahRedisGagalBeruntun() {
        givenRedisValueOps();
        when(valueOps.get(anyString())).thenThrow(new IllegalStateException("redis down"));
        UUID id = UUID.randomUUID();

        for (int i = 0; i < 7; i++) {
            assertThat(cache.entity(MasterDataCache.productKey(id), Long.class,
                    () -> Optional.of(12000L))).contains(12000L);
        }

        verify(valueOps, times(5)).get(anyString()); // panggilan ke-6 & 7 ditolak breaker
    }

    /** Retry HANYA di invalidasi: gagal transient sekali → dicoba ulang → sukses. */
    @Test
    void invalidasiDiRetrySekaliLaluBerhasil() {
        when(redis.delete(anyString()))
                .thenThrow(new IllegalStateException("blip transient"))
                .thenReturn(Boolean.TRUE);

        cache.evict(MasterDataCache.outletKey(UUID.randomUUID()));

        verify(redis, times(2)).delete(anyString());
    }

    /** Redis mati saat BACA → fallback langsung ke DB, bukan error 500. */
    @Test
    void entityFallbackKeDbSaatRedisMati() {
        givenRedisValueOps();
        when(valueOps.get(anyString())).thenThrow(new IllegalStateException("redis down"));

        Optional<Long> result = cache.entity(MasterDataCache.productKey(UUID.randomUUID()),
                Long.class, () -> Optional.of(12000L));

        assertThat(result).contains(12000L);
    }

    @Test
    void listFallbackKeDbSaatRedisMati() {
        givenRedisValueOps();
        when(valueOps.get(anyString())).thenThrow(new IllegalStateException("redis down"));

        List<String> result = cache.list("products", "p", LIST_TYPE, () -> List.of("dari-db"));

        assertThat(result).containsExactly("dari-db");
    }

    /** Gagal MENYIMPAN hasil miss ke cache juga tidak menggagalkan request. */
    @Test
    void gagalSimpanKeCacheTetapMengembalikanHasilDb() {
        givenRedisValueOps();
        when(valueOps.get(anyString())).thenReturn(null);
        org.mockito.Mockito.doThrow(new IllegalStateException("redis down"))
                .when(valueOps).set(anyString(), anyString(), any(Duration.class));

        List<String> result = cache.list("products", "p", LIST_TYPE, () -> List.of("dari-db"));

        assertThat(result).containsExactly("dari-db");
    }

    /** Setelah bump, kunci list memakai versi baru → hasil lama tak pernah terbaca. */
    @Test
    void bumpVersionMembuatKunciListLamaTidakTerbaca() {
        givenRedisValueOps();
        cache.bumpVersion("products", "categories");
        verify(valueOps).increment("master:products:ver");
        verify(valueOps).increment("master:categories:ver");

        when(valueOps.get("master:products:ver")).thenReturn("8");
        when(valueOps.get("master:products:list:8:p")).thenReturn(null);
        cache.list("products", "p", LIST_TYPE, () -> List.of("baru"));
        verify(valueOps).get("master:products:list:8:p"); // bukan versi lama
    }
}
