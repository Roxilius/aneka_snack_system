package com.anekasnack.reporting.model;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

/**
 * Satu baris audit BESERTA nilai sebelum &amp; sesudah (UC-O-24 skenario 3, §20.2).
 *
 * <p><b>{@code before}/{@code after} adalah objek JSON, bukan String.</b> Dialog detail
 * membandingkan kunci demi kunci; mengirimkannya sebagai String memaksa klien mem-parse
 * data yang belum lewat skema boundary, dan satu baris lama yang bentuknya berbeda akan
 * menjatuhkan seluruh dialog alih-alih satu baris.
 *
 * <p>Keduanya boleh {@code null}: CREATE tak punya sebelum, DELETE tak punya sesudah, dan
 * reset password sengaja tak punya keduanya — dua objek kosong berdampingan terbaca
 * sebagai "tidak ada yang berubah", padahal yang terjadi justru perubahan yang isinya
 * tak boleh dicatat.
 */
public record AuditLogDetailResponse(
        UUID id,
        LocalDateTime createdAt,
        UUID userId,
        String userName,
        String action,
        String entityType,
        UUID entityId,
        String summary,
        String ipAddress,
        String userAgent,
        Map<String, Object> before,
        Map<String, Object> after
) {
}
