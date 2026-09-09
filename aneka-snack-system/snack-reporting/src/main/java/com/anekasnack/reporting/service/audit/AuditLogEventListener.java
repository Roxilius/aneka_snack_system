package com.anekasnack.reporting.service.audit;

import com.anekasnack.common.event.AuditLogEvent;
import com.anekasnack.reporting.entity.AuditAction;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Menyimpan {@link AuditLogEvent} yang dipancarkan modul lain (FR-AUDIT-01).
 *
 * <p><b>{@code AFTER_COMMIT}, bukan listener biasa.</b> Listener biasa berjalan di dalam
 * transaksi penerbit, sehingga perubahan yang ternyata di-rollback tetap meninggalkan
 * baris audit: jejak atas sesuatu yang tidak pernah terjadi. Harga yang dibayar tercatat
 * di javadoc {@link AuditLogRecorder} — sesudah commit, baris audit bisa hilang.
 *
 * <p><b>{@code REQUIRES_NEW} ditulis eksplisit.</b> Pada fase ini tidak ada transaksi
 * aktif; tanpa anotasi, penyimpanan menumpang transaksi yang dibuka Spring Data sendiri —
 * bekerja, tetapi bergantung pada detail implementasi yang tak terlihat dari kode ini.
 *
 * <p><b>Tidak pernah melempar.</b> Exception di fase ini tidak membatalkan apa pun (commit
 * sudah terjadi) tetapi merambat ke pemanggil dan menggagalkan request yang SUDAH sukses —
 * pengguna melihat galat atas perubahan yang sebenarnya tersimpan, lalu mengulanginya.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AuditLogEventListener {

    private final AuditLogRecorder recorder;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onAuditLogEvent(AuditLogEvent event) {
        try {
            AuditAction action = parseAction(event.action());
            if (action == null) {
                return;
            }
            recorder.recordSerialized(event.entityType(), event.entityId(), action,
                    event.beforeJson(), event.afterJson(), event.summary(), event.actor());
        } catch (RuntimeException e) {
            log.error("Gagal menyimpan jejak audit {} {} pada {}",
                    event.action(), event.entityType(), event.entityId(), e);
        }
    }

    /**
     * Aksi di luar katalog DIBUANG, bukan dilempar: {@code action} sengaja String di
     * {@code snack-common} (yang dilarang tahu domain), sehingga nilai asing hanya bisa
     * dijaga di sini dan di CHECK constraint V014. Melemparnya menghasilkan log error yang
     * tak bisa ditindaklanjuti siapa pun — barisnya toh akan ditolak Postgres juga.
     */
    private AuditAction parseAction(String action) {
        try {
            return AuditAction.valueOf(action);
        } catch (IllegalArgumentException | NullPointerException e) {
            log.warn("Jejak audit dibuang: aksi '{}' di luar katalog", action);
            return null;
        }
    }
}
