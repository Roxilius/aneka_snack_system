package com.anekasnack.sales.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Quotation / Surat Jalan (doc_no SI-MMyy-NNNNNN).
 * Konsinyasi: PENDING sampai di-balance; direct sale/walk-in: langsung SUCCESS.
 * Walk-in: outlet_id NULL + is_walk_in TRUE (CHECK constraint di DDL).
 */
@Entity
@Table(name = "quotations", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class Quotation {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "doc_no", nullable = false, length = 20)
    private String docNo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "activity_id")
    private Activity activity;

    /** FK lintas modul ke outlets(id) — UUID polos; null bila walk-in. */
    @Column(name = "outlet_id")
    private UUID outletId;

    /** FK lintas modul ke trips(id) — UUID polos. */
    @Column(name = "trip_id", nullable = false)
    private UUID tripId;

    @Column(name = "customer_name", length = 120)
    private String customerName;

    @Column(name = "customer_phone", length = 20)
    private String customerPhone;

    @Column(name = "is_walk_in", nullable = false)
    private boolean isWalkIn = false;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private QuotationStatus status = QuotationStatus.PENDING;

    @Column(name = "is_returned", nullable = false)
    private boolean isReturned = false;

    @Column(name = "subtotal", nullable = false)
    private Long subtotal = 0L;

    @Column(name = "notes")
    private String notes;

    @Column(name = "created_by_user_id", nullable = false)
    private UUID createdByUserId;

    /**
     * Zona (id IANA, mis. {@code Asia/Makassar}) tempat dokumen ini DIBUAT — dikirim
     * klien, bukan diturunkan dari provinsi outlet (walk-in tidak punya outlet).
     * {@code createdAt} tetap UTC; ini semata cara menampilkan ulang momen yang sama
     * dengan jam dinding sales.
     */
    @Column(name = "created_tz", nullable = false, length = 64)
    private String createdTz;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
