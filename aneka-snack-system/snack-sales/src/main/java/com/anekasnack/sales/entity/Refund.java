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
 * Permintaan refund (doc_no RF-MMyy-NNNNNN); tidak berefek apa pun
 * sebelum APPROVED oleh Owner. CASH → outflow trip; CREDIT → tambah
 * customer_credit_balances (FR-REFUND-02).
 */
@Entity
@Table(name = "refunds", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class Refund {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "doc_no", nullable = false, length = 20)
    private String docNo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "invoice_id", nullable = false)
    private Invoice invoice;

    /** FK lintas modul ke outlets(id) — UUID polos. */
    @Column(name = "outlet_id", nullable = false)
    private UUID outletId;

    /** FK lintas modul ke trips(id) — null bila refund di luar trip. */
    @Column(name = "trip_id")
    private UUID tripId;

    @Enumerated(EnumType.STRING)
    @Column(name = "refund_method", nullable = false, length = 10)
    private RefundMethod refundMethod;

    @Column(name = "total_amount", nullable = false)
    private Long totalAmount;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private RefundStatus status = RefundStatus.PENDING_APPROVAL;

    @Column(name = "reason", nullable = false)
    private String reason;

    @Column(name = "requested_by_user_id", nullable = false)
    private UUID requestedByUserId;

    /**
     * Zona (id IANA, mis. {@code Asia/Makassar}) tempat refund ini DIAJUKAN — dikirim
     * klien. {@code createdAt} tetap UTC; ini semata cara menampilkan ulang momen yang
     * sama dengan jam dinding PENGAJU di lapangan, bukan jam owner yang menyetujui
     * belakangan dari kantor.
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
