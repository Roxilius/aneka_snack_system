package com.anekasnack.reporting.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Jejak audit perubahan entity sensitif (outlets, harga, users, refunds,
 * system_settings, products). Append-only; retensi 12 bulan via
 * fn_cleanup_audit_logs() (V016), dipicu AuditLogCleanupJob atau pg_cron.
 */
@Entity
@Table(name = "audit_logs", schema = "reporting")
@Getter
@Setter
@NoArgsConstructor
public class AuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /** Nama tabel entity yang berubah, mis. 'outlets'. */
    @Column(name = "entity_type", nullable = false, length = 50)
    private String entityType;

    @Column(name = "entity_id", nullable = false)
    private UUID entityId;

    @Enumerated(EnumType.STRING)
    @Column(name = "action", nullable = false, length = 20)
    private AuditAction action;

    /** Snapshot sebelum perubahan (JSONB); null untuk CREATE. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "before_json")
    private String beforeJson;

    /** Snapshot sesudah perubahan (JSONB); null untuk DELETE. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "after_json")
    private String afterJson;

    /** Ringkasan 1 baris untuk list view, mis. "price 12000 → 13000". */
    @Column(name = "summary")
    private String summary;

    /** FK lintas modul ke users(id) — null untuk system action. */
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "ip_address", length = 45)
    private String ipAddress;

    @Column(name = "user_agent")
    private String userAgent;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
