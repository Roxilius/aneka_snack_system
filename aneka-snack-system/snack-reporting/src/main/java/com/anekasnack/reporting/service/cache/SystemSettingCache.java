package com.anekasnack.reporting.service.cache;

import com.anekasnack.reporting.model.SystemSettingResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Supplier;

/**
 * Cache pengaturan sistem (UC-O-25 pascakondisi 2; OWNER_FLOW §F-17) — satu potret
 * UTUH seluruh baris, terurut, bukan satu kunci per pengaturan.
 *
 * <p>Potret utuh, sebab tak satu pun pemanggil membutuhkan sebagian: layar memuat
 * ke-12 baris sekaligus, dan penyaringan {@code category} dikerjakan atas potret yang
 * sama. Cache per-kunci akan menghasilkan jalur yang bisa memuat separuh isi.
 *
 * <p><b>Kenapa in-memory, bukan menyalin {@code MasterDataCache} yang berbasis Redis.</b>
 * {@code MasterDataCache} memecahkan masalah yang tidak dimiliki pengaturan: ribuan
 * produk/outlet × kombinasi filter × halaman, sehingga ia butuh versioning namespace
 * agar invalidasinya O(1) tanpa SCAN. Pengaturan adalah 12 baris tanpa filter dan tanpa
 * halaman. Menyalin polanya berarti menyeret {@code spring-boot-starter-data-redis} ke
 * modul ini demi satu daftar 12 entri, beserta jalur serialisasi dan resilience guard
 * yang harus dirawat selamanya.
 *
 * <p><b>Batas yang harus disadari:</b> aplikasi ini satu deployable, jadi invalidasi
 * mengenai seluruh pembacanya. Bila kelak dijalankan LEBIH DARI SATU instans, invalidasi
 * hanya mengenai instans yang menerima PUT, dan instans lain memajang nilai lama sampai
 * TTL lewat. TTL {@value #TTL_SECONDS} detik ada persis untuk membatasi itu — dan itulah
 * satu-satunya pemicu untuk pindah ke Redis. Pindahnya cukup mengganti isi kelas ini;
 * antarmukanya tidak berubah.
 *
 * <p>Isinya {@link SystemSettingResponse} — record yang tak bisa berubah — bukan entity
 * JPA. Entity yang disimpan melewati batas transaksinya akan berdiri detached di dalam
 * cache, dan pembaca berikutnya bisa memicu lazy load pada session yang sudah tertutup.
 */
@Slf4j
@Component
public class SystemSettingCache {

    private static final int TTL_SECONDS = 60;
    private static final Duration TTL = Duration.ofSeconds(TTL_SECONDS);

    private final AtomicReference<Snapshot> snapshot = new AtomicReference<>();

    /** Seluruh pengaturan terurut; dimuat lewat {@code loader} bila kosong/kedaluwarsa. */
    public List<SystemSettingResponse> all(Supplier<List<SystemSettingResponse>> loader) {
        Snapshot current = snapshot.get();
        if (current != null && !current.isExpired()) {
            return current.settings();
        }
        List<SystemSettingResponse> loaded = List.copyOf(loader.get());
        snapshot.set(new Snapshot(loaded, Instant.now()));
        return loaded;
    }

    /**
     * Kosongkan cache — DITUNDA sampai transaksi commit.
     *
     * <p>Alasannya sama dengan {@code MasterDataCache.afterCommit}: mengosongkan cache
     * sebelum commit membuka jendela di mana request lain mengisinya ulang dengan nilai
     * LAMA, yang lalu bertahan sampai TTL. Bila transaksinya rollback, cache memang tidak
     * perlu disentuh sama sekali. Di luar transaksi → langsung jalan.
     */
    public void invalidate() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    clear();
                }
            });
        } else {
            clear();
        }
    }

    private void clear() {
        snapshot.set(null);
        log.debug("Cache pengaturan sistem dikosongkan");
    }

    private record Snapshot(List<SystemSettingResponse> settings, Instant loadedAt) {

        boolean isExpired() {
            return loadedAt.plus(TTL).isBefore(Instant.now());
        }
    }
}
