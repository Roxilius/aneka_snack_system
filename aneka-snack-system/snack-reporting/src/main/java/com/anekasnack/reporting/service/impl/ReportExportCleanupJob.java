package com.anekasnack.reporting.service.impl;

import com.anekasnack.reporting.entity.ReportExport;
import com.anekasnack.reporting.repository.ReportExportRepository;
import com.anekasnack.reporting.service.export.ReportExportLimits;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

/**
 * Penyapu berkas ekspor kedaluwarsa (UC-O-26 §19). Pola {@code IdempotencyCleanupJob}.
 *
 * <p><b>Dua langkah dengan tenggat yang BERBEDA, dan pemisahan itu yang penting.</b> Berkasnya
 * disapu setelah {@link ReportExportLimits#FILE_RETENTION_DAYS}, tetapi BARIS riwayatnya
 * bertahan sampai {@link ReportExportLimits#HISTORY_RETENTION_DAYS}. Menyamakan keduanya
 * merusak salah satu dari dua sisi: riwayat yang lenyap bersama berkasnya membuat owner
 * mengira ekspornya tak pernah dibuat, sementara memegang bytes selamanya membuat tabel job
 * tumbuh sebesar seluruh laporan yang pernah diminta perusahaan ini.</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ReportExportCleanupJob {

    private final ReportExportRepository repository;

    /**
     * Zona eksplisit: container berjalan UTC, jadwalnya dinyatakan WIB — sama seperti
     * {@code IdempotencyCleanupJob}. Pukul 02:30, tiga puluh menit setelahnya, supaya kedua
     * pekerjaan latar tidak berebut scheduler pool yang sama.
     */
    @Scheduled(cron = "0 30 2 * * *", zone = "Asia/Jakarta")
    @Transactional
    public void sapuBerkasKadaluwarsa() {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);

        // 1) Kosongkan byte berkas — BARISNYA tetap berdiri.
        int purged = repository.purgeExpiredFiles(now);

        // 2) Buang riwayat yang sudah terlalu tua untuk berguna.
        List<ReportExport> tooOld = repository.findByCreatedAtBefore(
                now.minusDays(ReportExportLimits.HISTORY_RETENTION_DAYS));
        repository.deleteAll(tooOld);

        if (purged > 0 || !tooOld.isEmpty()) {
            log.info("Cleanup ekspor: {} berkas disapu, {} baris riwayat dibuang",
                    purged, tooOld.size());
        }
    }
}
