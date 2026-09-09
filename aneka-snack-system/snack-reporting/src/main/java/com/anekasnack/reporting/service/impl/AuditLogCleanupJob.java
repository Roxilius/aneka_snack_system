package com.anekasnack.reporting.service.impl;

import com.anekasnack.reporting.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Penyapu jejak audit yang lewat retensi (FR-AUDIT-04). Pola {@link ReportExportCleanupJob}.
 *
 * <p><b>Aturannya tidak ditulis ulang di sini.</b> Yang menghitung batas dan menghapus
 * barisnya adalah {@code fn_cleanup_audit_logs()} (V016), yang juga dipanggil pg_cron pada
 * instalasi yang punya extension itu. Kelas ini hanyalah pemicu untuk Postgres polos —
 * menyalin aturan retensinya ke Java akan melahirkan definisi kedua yang bisa menyimpang
 * dari yang benar-benar dijalankan, dan yang menyimpang adalah batas hilangnya data.
 * Menjalankan keduanya sekaligus tidak berbahaya: DELETE-nya idempoten.
 *
 * <p>Bulanan, sesuai FR-AUDIT-04 — dan itu sebabnya {@code oldestRetainedAt} yang dikirim
 * ke layar adalah BATAS retensi, bukan baris tertua yang benar-benar masih ada.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AuditLogCleanupJob {

    private final AuditLogRepository repository;

    /** Zona eksplisit: container berjalan UTC sedangkan jadwalnya dinyatakan WIB. */
    @Scheduled(cron = "0 0 3 1 * *", zone = "Asia/Jakarta")
    @Transactional
    public void sapuJejakKadaluwarsa() {
        Integer deleted = repository.cleanupExpired();
        if (deleted != null && deleted > 0) {
            log.info("Cleanup audit log: {} baris dibuang", deleted);
        }
    }
}
