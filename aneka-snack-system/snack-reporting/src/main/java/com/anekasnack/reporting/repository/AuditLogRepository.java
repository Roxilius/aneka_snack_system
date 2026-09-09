package com.anekasnack.reporting.repository;

import com.anekasnack.reporting.entity.AuditAction;
import com.anekasnack.reporting.entity.AuditLog;
import com.anekasnack.reporting.model.AuditLogRow;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Baca-tulis {@code reporting.audit_logs} (append-only; tak pernah di-update).
 */
public interface AuditLogRepository extends JpaRepository<AuditLog, UUID> {

    /**
     * Daftar berfilter untuk UC-O-24.
     *
     * <p><b>Proyeksi, bukan {@code Page<AuditLog>}.</b> Endpoint daftar sengaja tidak
     * membawa {@code before}/{@code after} (§20.1), dan memuat entity penuh menyeret dua
     * kolom JSONB pada SETIAP baris setiap halaman — pelajaran yang sama dengan kolom
     * BYTEA di UC-O-26, hanya lebih ringan. Detailnya diambil endpoint kedua.
     *
     * <p><b>{@code cast(:dateFrom as timestamp)} wajib pada cek null.</b> Tanpa cast,
     * PostgreSQL tidak bisa menyimpulkan tipe parameter yang bernilai null dan menolak
     * seluruh query — gagalnya saat dieksekusi, bukan saat kompilasi.
     *
     * <p><b>{@code dateTo} dibandingkan EKSKLUSIF</b> terhadap awal hari berikutnya.
     * Membandingkan {@code <=} terhadap awal hari yang diminta akan membuang seluruh hari
     * terakhir rentang, dan gejalanya "perubahan hari ini tidak muncul" — bukan galat.
     */
    @Query(value = """
            select new com.anekasnack.reporting.model.AuditLogRow(
                a.id, a.createdAt, a.userId, a.action, a.entityType, a.entityId, a.summary)
            from AuditLog a
            where (cast(:entityType as string) is null or a.entityType = :entityType)
              and (cast(:entityId as uuid) is null or a.entityId = :entityId)
              and (:action is null or a.action = :action)
              and (cast(:userId as uuid) is null or a.userId = :userId)
              and (cast(:dateFrom as timestamp) is null or a.createdAt >= :dateFrom)
              and (cast(:dateTo as timestamp) is null or a.createdAt < :dateTo)
            """,
            countQuery = """
            select count(a)
            from AuditLog a
            where (cast(:entityType as string) is null or a.entityType = :entityType)
              and (cast(:entityId as uuid) is null or a.entityId = :entityId)
              and (:action is null or a.action = :action)
              and (cast(:userId as uuid) is null or a.userId = :userId)
              and (cast(:dateFrom as timestamp) is null or a.createdAt >= :dateFrom)
              and (cast(:dateTo as timestamp) is null or a.createdAt < :dateTo)
            """)
    Page<AuditLogRow> search(@Param("entityType") String entityType,
                             @Param("entityId") UUID entityId,
                             @Param("action") AuditAction action,
                             @Param("userId") UUID userId,
                             @Param("dateFrom") LocalDateTime dateFrom,
                             @Param("dateTo") LocalDateTime dateTo,
                             Pageable pageable);

    /**
     * Memanggil penyapu retensi yang aturannya hidup di DB (V016).
     *
     * <p>Aturan retensinya sengaja TIDAK disalin ke Java: {@code fn_cleanup_audit_logs()}
     * juga dipanggil pg_cron di instalasi yang punya extension itu, dan dua definisi
     * retensi yang berdampingan pasti menyimpang. Yang di sini hanyalah pemicunya untuk
     * Postgres polos.
     *
     * <p>SELECT yang di dalamnya melakukan DELETE, jadi pemanggilnya wajib
     * {@code @Transactional}; {@code @Modifying} tidak dipakai karena ia mengembalikan
     * jumlah baris yang terhapus.
     */
    @Query(value = "select fn_cleanup_audit_logs()", nativeQuery = true)
    Integer cleanupExpired();
}
