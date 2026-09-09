package com.anekasnack.sales.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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

    /**
     * <b>DITETAPKAN, bukan digenerate Hibernate</b> (21 Agu 2026).
     *
     * <p>Kunjungan boleh lahir OFFLINE, dan seluruh dokumen yang menempel padanya —
     * quotation, checkout, swap, foto — menunjuk {@code activityId}. Selama id-nya baru ada
     * setelah server menjawab, tak satu pun dokumen itu bisa diantrekan di lapangan tanpa
     * sinyal: perangkat tidak punya apa pun untuk ditunjuk.</p>
     *
     * <p>Karena itu {@code @GeneratedValue} DILEPAS: service yang menetapkannya — id kiriman
     * klien bila ada, {@code UUID.randomUUID()} bila tidak. Id yang sudah terpakai dibalas
     * 409 {@code DUPLICATE_RESOURCE}; dengan {@code @GeneratedValue} yang lama, id kiriman
     * klien justru ditimpa diam-diam dan dokumen anaknya menunjuk kunjungan yang tak pernah
     * ada.</p>
     */
    @Id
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

    /**
     * Boleh null HANYA bila device gagal lock GPS dalam 10 detik (R-06) — GPS keterangan,
     * bukan syarat.
     *
     * <p>Komentar lama di sini menambahkan "dan selalu null untuk WALK_IN". Itu tidak pernah
     * ditegakkan di mana pun (DDL, service, maupun skema kontrak tak mencabangkan {@code kind})
     * dan sejak 1 Sep 2026 juga tidak lagi menggambarkan perilaku klien: walk-in justru paling
     * membutuhkannya, sebab ia dokumen yang tak menempel pada outlet mana pun sehingga
     * koordinat check-in adalah satu-satunya keterangan letaknya.
     */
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
