package com.anekasnack.platform.service.impl;

import com.anekasnack.platform.repository.IdempotencyKeyRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * Membersihkan {@code idempotency_keys} yang kadaluwarsa, tiap hari 02:00 WIB
 * (DB_SCHEMA §6.3/§7.3).
 *
 * <p>Dijadwalkan di aplikasi, bukan pg_cron: image {@code postgres:16} resmi
 * tidak memuat extension itu, sehingga DO block penjadwalan di V005 dilewati.
 * Fungsi SQL {@code fn_cleanup_expired_tokens()} sengaja TIDAK dipanggil —
 * ia juga menghapus {@code refresh_tokens}, tabel milik snack-auth yang sudah
 * tidak dipakai (refresh token hidup di Redis dengan TTL). Modul ini hanya
 * membereskan tabelnya sendiri.</p>
 *
 * <p>Baris kadaluwarsa yang belum sempat terhapus tidak berbahaya: lookup
 * memfilter {@code expires_at} dan memperlakukannya sebagai miss (§3.2).
 * Jadi job ini soal kebersihan tabel, bukan korektness.</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class IdempotencyCleanupJob {

    private final IdempotencyKeyRepository idempotencyKeyRepository;

    /** Zona eksplisit: container berjalan UTC, jadwal §7.3 dinyatakan WIB. */
    @Scheduled(cron = "0 0 2 * * *", zone = "Asia/Jakarta")
    @Transactional
    public void hapusKeyKadaluwarsa() {
        long deleted = idempotencyKeyRepository.deleteByExpiresAtBefore(LocalDateTime.now());
        if (deleted > 0) {
            log.info("Cleanup idempotency_keys: {} baris kadaluwarsa dihapus", deleted);
        } else {
            log.debug("Cleanup idempotency_keys: tidak ada baris kadaluwarsa");
        }
    }
}
