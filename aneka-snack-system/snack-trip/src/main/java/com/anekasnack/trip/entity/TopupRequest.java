package com.anekasnack.trip.entity;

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
 * Permintaan top-up sales dari lapangan (van menipis) → memicu cargo shipment
 * on-demand oleh warehouse (amandemen 19 Jul, DB_SCHEMA §3.12.3).
 */
@Entity
@Table(name = "topup_requests", schema = "trip")
@Getter
@Setter
@NoArgsConstructor
public class TopupRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "trip_id", nullable = false)
    private Trip trip;

    @Column(name = "requested_by_user_id", nullable = false)
    private UUID requestedByUserId;

    /** Usulan loket/kota tujuan (WH menetapkan final di cargo shipment). */
    @Column(name = "destination", length = 200)
    private String destination;

    @Column(name = "notes")
    private String notes;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private TopupRequestStatus status = TopupRequestStatus.PENDING;

    @Column(name = "reject_reason")
    private String rejectReason;

    /** Cargo shipment yang memenuhi request (in-module, diisi saat WH memenuhi). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cargo_shipment_id")
    private CargoShipment cargoShipment;

    /**
     * Zona (id IANA) tempat permintaan ini DIAJUKAN — dikirim klien sales.
     * {@code createdAt} tetap UTC. Permintaan top-up tidak menggerakkan stok, jadi tidak
     * ada dokumen turunan yang mewarisinya; zonanya tetap dicatat supaya gudang membaca
     * "diminta pukul berapa DI SANA", bukan pukul berapa di kantor.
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
