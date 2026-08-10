package com.anekasnack.sales.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Bukti terima pembayaran (doc_no OR-MMyy-NNNNNN); kombinasi cash + transfer,
 * CHECK: cash_amount + transfer_amount = total_amount, transfer wajib ber-ref.
 */
@Entity
@Table(name = "receipts", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class Receipt {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "doc_no", nullable = false, length = 20)
    private String docNo;

    /** FK lintas modul ke outlets(id) — UUID polos; null bila walk-in. */
    @Column(name = "outlet_id")
    private UUID outletId;

    /** FK lintas modul ke trips(id) — UUID polos. */
    @Column(name = "trip_id", nullable = false)
    private UUID tripId;

    @Column(name = "is_walk_in", nullable = false)
    private boolean isWalkIn = false;

    @Column(name = "total_amount", nullable = false)
    private Long totalAmount;

    @Column(name = "cash_amount", nullable = false)
    private Long cashAmount = 0L;

    @Column(name = "transfer_amount", nullable = false)
    private Long transferAmount = 0L;

    /** Nomor referensi transfer/QRIS; wajib bila transfer_amount > 0. */
    @Column(name = "transfer_ref", length = 100)
    private String transferRef;

    @Column(name = "notes")
    private String notes;

    @Column(name = "received_by_user_id", nullable = false)
    private UUID receivedByUserId;

    @Column(name = "received_at", nullable = false)
    private LocalDateTime receivedAt = LocalDateTime.now();

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
