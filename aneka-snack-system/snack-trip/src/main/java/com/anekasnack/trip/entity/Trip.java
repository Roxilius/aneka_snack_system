package com.anekasnack.trip.entity;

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
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Perjalanan van canvasing satu sales menyusuri satu rute (±14 hari).
 * Semua FK-nya lintas modul (route → master, sales/creator → auth,
 * van location → stock) sehingga disimpan UUID polos (PDD §2.4.2).
 */
@Entity
@Table(name = "trips", schema = "trip")
@Getter
@Setter
@NoArgsConstructor
public class Trip {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "route_id", nullable = false)
    private UUID routeId;

    @Column(name = "sales_user_id", nullable = false)
    private UUID salesUserId;

    /** Lokasi stok bertipe VAN milik sales pada trip ini. */
    @Column(name = "van_location_id", nullable = false)
    private UUID vanLocationId;

    @Column(name = "planned_start_date", nullable = false)
    private LocalDate plannedStartDate;

    @Column(name = "planned_end_date")
    private LocalDate plannedEndDate;

    @Column(name = "actual_start_at")
    private LocalDateTime actualStartAt;

    @Column(name = "actual_end_at")
    private LocalDateTime actualEndAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private TripStatus status = TripStatus.PLANNED;

    @Column(name = "notes")
    private String notes;

    @Column(name = "created_by_user_id", nullable = false)
    private UUID createdByUserId;

    /**
     * Zona (id IANA, mis. {@code Asia/Makassar}) tempat baris ini DIBUAT — dikirim
     * klien, bukan diturunkan dari rute. Kolom waktu tetap UTC; ini semata cara
     * menampilkan ulang momen yang sama dengan jam dinding pembuatnya.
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
