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
 * Titip barang (parkir stok saat van/cargo penuh) di lokasi ad-hoc — generik,
 * menggantikan cargo_titip_balances (amandemen 19 Jul, DB_SCHEMA §3.12.2).
 * BEDA dari konsinyasi (Quotation PENDING). Outstanding lintas-trip.
 */
@Entity
@Table(name = "stock_titips", schema = "trip")
@Getter
@Setter
@NoArgsConstructor
public class StockTitip {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "trip_id", nullable = false)
    private Trip trip;

    /** FK lintas modul ke stock_locations(id) — asal (VAN / CARGO_IN_TRANSIT), UUID polos. */
    @Column(name = "source_location_id", nullable = false)
    private UUID sourceLocationId;

    /** FK lintas modul ke stock_locations(id) bertipe CARGO_TITIP ad-hoc — UUID polos. */
    @Column(name = "titip_location_id", nullable = false)
    private UUID titipLocationId;

    @Column(name = "created_by_user_id", nullable = false)
    private UUID createdByUserId;

    @Column(name = "titiped_at", nullable = false)
    private LocalDateTime titipedAt = LocalDateTime.now();

    @Column(name = "notes")
    private String notes;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private StockTitipStatus status = StockTitipStatus.OPEN;

    /**
     * Zona (id IANA) tempat penitipan ini DICATAT — dikirim klien sales.
     * {@code titipedAt} tetap UTC. Movement OUT van → IN lokasi titip mewarisi zona di
     * sini; titip terjadi di tempat arbitrer sepanjang rute yang bisa melintasi batas
     * zona.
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
