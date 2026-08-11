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

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

/** Kiriman restock via ekspedisi cargo ke kota di depan rute (doc_no CG-MMyy-NNNNNN). */
@Entity
@Table(name = "cargo_shipments", schema = "trip")
@Getter
@Setter
@NoArgsConstructor
public class CargoShipment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "doc_no", nullable = false, length = 20)
    private String docNo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "trip_id", nullable = false)
    private Trip trip;

    @Column(name = "expedition", nullable = false, length = 100)
    private String expedition;

    @Column(name = "tracking_no", length = 100)
    private String trackingNo;

    @Column(name = "destination_city", nullable = false, length = 100)
    private String destinationCity;

    @Column(name = "destination_loket", length = 200)
    private String destinationLoket;

    @Column(name = "shipped_at", nullable = false)
    private LocalDateTime shippedAt = LocalDateTime.now();

    @Column(name = "estimated_arrival_at")
    private LocalDateTime estimatedArrivalAt;

    /** Berat total kiriman (kg) — referensi tarif ekspedisi (amandemen 19 Jul). */
    @Column(name = "total_weight_kg", precision = 10, scale = 3)
    private BigDecimal totalWeightKg;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private CargoShipmentStatus status = CargoShipmentStatus.IN_TRANSIT;

    @Column(name = "notes")
    private String notes;

    @Column(name = "created_by_user_id", nullable = false)
    private UUID createdByUserId;

    /**
     * Zona (id IANA, mis. {@code Asia/Makassar}) tempat pengiriman ini DICATAT —
     * dikirim klien. {@code shippedAt} tetap UTC; ini semata cara menampilkan ulang
     * momen yang sama dengan jam dinding pencatatnya, yang berdiri di loket ekspedisi
     * dan bisa berbeda zona dari gudang pusat.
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
