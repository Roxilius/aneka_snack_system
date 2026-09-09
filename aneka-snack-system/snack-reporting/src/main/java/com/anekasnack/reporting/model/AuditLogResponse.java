package com.anekasnack.reporting.model;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Satu baris daftar audit (UC-O-24, API_CONTRACT §20.1).
 *
 * @param userId   {@code null} untuk aksi sistem (job terjadwal).
 * @param userName nama pelaku; {@code null} bila aksi sistem ATAU akunnya tak ditemukan —
 *                 layar membedakan keduanya lewat {@code userId}. Akun yang sudah dihapus
 *                 TETAP terlabeli: jejak yang kehilangan nama pelakunya begitu orangnya
 *                 keluar berhenti menjawab pertanyaan yang membuatnya ada.
 */
public record AuditLogResponse(
        UUID id,
        LocalDateTime createdAt,
        UUID userId,
        String userName,
        String action,
        String entityType,
        UUID entityId,
        String summary
) {
}
