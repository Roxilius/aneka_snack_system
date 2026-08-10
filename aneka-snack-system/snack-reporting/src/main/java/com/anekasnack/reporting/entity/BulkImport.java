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
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Riwayat bulk import master data via CSV (outlets/products/prices).
 * Alur: DRAFT (uploaded + validated) → CONFIRMED / FAILED / CANCELED.
 */
@Entity
@Table(name = "bulk_imports", schema = "reporting")
@Getter
@Setter
@NoArgsConstructor
public class BulkImport {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /**
     * Target: 'outlets' | 'products' | 'outlet_product_prices' —
     * nilai CHECK di DDL lowercase (nama tabel), sengaja String bukan enum.
     */
    @Column(name = "target_entity", nullable = false, length = 50)
    private String targetEntity;

    @Column(name = "file_name", nullable = false)
    private String fileName;

    /** URL file CSV asli, untuk audit. */
    @Column(name = "file_url", length = 500)
    private String fileUrl;

    @Column(name = "total_rows", nullable = false)
    private Integer totalRows = 0;

    @Column(name = "valid_rows", nullable = false)
    private Integer validRows = 0;

    @Column(name = "error_rows", nullable = false)
    private Integer errorRows = 0;

    /** JSONB: [{line, reason}, ...]. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "errors_json")
    private String errorsJson;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private BulkImportStatus status = BulkImportStatus.DRAFT;

    @Column(name = "confirmed_at")
    private LocalDateTime confirmedAt;

    /** FK lintas modul ke users(id) — UUID polos. */
    @Column(name = "created_by_user_id", nullable = false)
    private UUID createdByUserId;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
