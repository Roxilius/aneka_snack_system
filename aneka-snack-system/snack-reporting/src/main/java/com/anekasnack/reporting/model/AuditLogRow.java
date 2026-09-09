package com.anekasnack.reporting.model;

import com.anekasnack.reporting.entity.AuditAction;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Proyeksi baris audit untuk DAFTAR — sengaja tanpa {@code before}/{@code after}.
 *
 * <p>Internal repository→service; yang keluar ke klien adalah {@link AuditLogResponse}
 * yang sudah membawa nama pelakunya.
 */
public record AuditLogRow(
        UUID id,
        LocalDateTime createdAt,
        UUID userId,
        AuditAction action,
        String entityType,
        UUID entityId,
        String summary
) {
}
