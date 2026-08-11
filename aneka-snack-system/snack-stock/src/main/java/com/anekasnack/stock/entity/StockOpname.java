package com.anekasnack.stock.entity;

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

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/** Stock opname (doc_no OP-MMyy-NNNNNN); selisih men-generate movement ADJUSTMENT. */
@Entity
@Table(name = "stock_opnames", schema = "stock")
@Getter
@Setter
@NoArgsConstructor
public class StockOpname {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "doc_no", nullable = false, length = 20)
    private String docNo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "location_id", nullable = false)
    private StockLocation location;

    @Column(name = "opname_date", nullable = false)
    private LocalDate opnameDate = LocalDate.now();

    /**
     * Diisi bila opname akhir trip van — FK virtual lintas modul ke trips(id),
     * tanpa constraint di DDL (DB_SCHEMA §3.4).
     */
    @Column(name = "trip_id")
    private UUID tripId;

    @Column(name = "notes")
    private String notes;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private OpnameStatus status = OpnameStatus.DRAFT;

    @Column(name = "created_by_user_id", nullable = false)
    private UUID createdByUserId;

    /**
     * Zona (id IANA, mis. {@code Asia/Makassar}) tempat dokumen ini DIBUAT — dikirim
     * klien, bukan diturunkan dari lokasi. {@code createdAt} tetap UTC; kolom ini
     * semata cara menampilkan ulang momen yang sama dengan jam dinding pembuatnya.
     * Opname akhir trip dilakukan sales di tempat dia berada, bukan di gudang pusat.
     */
    @Column(name = "created_tz", nullable = false, length = 64)
    private String createdTz;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
