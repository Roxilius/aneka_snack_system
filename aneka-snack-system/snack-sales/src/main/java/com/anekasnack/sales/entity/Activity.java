package com.anekasnack.sales.entity;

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

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Satu episode kerja lapangan dalam sebuah trip — kunjungan ke outlet
 * ({@link ActivityKind#OUTLET_VISIT}, diawali check-in GPS + foto) ATAU penjualan
 * walk-in di depan van ({@link ActivityKind#WALK_IN}, dibuat implisit oleh
 * {@code POST /walk-in-sales}).
 *
 * <p>{@code outletId} nullable sejak 12 Agu 2026 dan dipasangkan dengan {@code kind}
 * lewat CHECK di DDL — walk-in tidak punya outlet. Sebelumnya kolom itu NOT NULL, dan
 * itulah satu-satunya alasan walk-in tak bisa menjadi activity.</p>
 *
 * <p>trip_id & outlet_id lintas modul → UUID polos (PDD §2.4.2).</p>
 */
@Entity
@Table(name = "activities", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class Activity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "trip_id", nullable = false)
    private UUID tripId;

    /** Null WAJIB bila {@code kind = WALK_IN}, WAJIB terisi bila {@code OUTLET_VISIT} (CHECK di DDL). */
    @Column(name = "outlet_id")
    private UUID outletId;

    @Enumerated(EnumType.STRING)
    @Column(name = "kind", nullable = false, length = 20)
    private ActivityKind kind = ActivityKind.OUTLET_VISIT;

    /** Hasil kunjungan; wajib NORMAL bila {@code kind = WALK_IN} (CHECK di DDL). */
    @Enumerated(EnumType.STRING)
    @Column(name = "service_type", nullable = false, length = 20)
    private ActivityServiceType serviceType = ActivityServiceType.NORMAL;

    /** Untuk WALK_IN: waktu transaksi dibuat — tidak ada ritual check-in tersendiri. */
    @Column(name = "check_in_at", nullable = false)
    private LocalDateTime checkInAt = LocalDateTime.now();

    /** Boleh null bila device gagal lock GPS dalam 10 detik (R-06), dan selalu null untuk WALK_IN. */
    @Column(name = "check_in_lat", precision = 10, scale = 7)
    private BigDecimal checkInLat;

    @Column(name = "check_in_lng", precision = 10, scale = 7)
    private BigDecimal checkInLng;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @Column(name = "canceled_at")
    private LocalDateTime canceledAt;

    @Column(name = "cancel_reason")
    private String cancelReason;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private ActivityStatus status = ActivityStatus.STARTED;

    @Column(name = "notes")
    private String notes;

    @Column(name = "sales_user_id", nullable = false)
    private UUID salesUserId;

    /**
     * Zona (id IANA, mis. {@code Asia/Makassar}) tempat kunjungan ini DICATAT — dikirim
     * klien, bukan diturunkan dari provinsi outlet. Menurunkannya dari outlet mustahil:
     * walk-in tidak punya outlet sama sekali. {@code checkInAt} tetap UTC; ini semata
     * cara menampilkan ulang momen yang sama dengan jam dinding sales.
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
