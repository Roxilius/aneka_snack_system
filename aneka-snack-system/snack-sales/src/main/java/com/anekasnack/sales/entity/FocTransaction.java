package com.anekasnack.sales.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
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
 * Pemberian barang gratis / FOC (doc_no FC-MMyy-NNNNNN), hanya lewat
 * POST /checkout; wajib minimal 1 foto bukti (FOC_PHOTO_REQUIRED).
 * total_value = informasi nilai, bukan revenue.
 */
@Entity
@Table(name = "foc_transactions", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class FocTransaction {

    /**
     * Id dokumen, DITETAPKAN service — bukan {@code @GeneratedValue}.
     *
     * <p>{@code @GeneratedValue} DILEPAS 25 Agu 2026, dan ketiadaannya bukan kosmetik.
     * Dokumen ini boleh lahir OFFLINE dan membawa UUID buatan perangkat (J8, §3.1a), jadi
     * id-nya sudah terisi saat {@code save()} dipanggil. Spring Data melihat id tidak null,
     * menyimpulkan entity ini DETACHED, lalu memanggil {@code merge()} — dan pada identifier
     * ber-{@code @GeneratedValue}, Hibernate memperlakukan id yang ada sebagai janji bahwa
     * barisnya ADA di database. Barisnya belum ada, maka yang terbit adalah
     * {@code StaleObjectStateException} ("Row was already updated or deleted by another
     * transaction") — 500 tanpa keterangan, pada dokumen yang sama sekali baru.</p>
     *
     * <p>Dengan identifier ASSIGNED, {@code merge()} yang tak menemukan barisnya jatuh
     * kembali ke penyisipan — persis yang dimaksud. Konsekuensinya: SETIAP jalur yang membuat
     * dokumen ini WAJIB menetapkan id-nya sendiri; id null tidak lagi diisi siapa pun.</p>
     *
     * <p>Pola yang sama sudah dipakai {@code Activity}, {@code Quotation}, dan
     * {@code Invoice} sejak 21 Agu 2026.</p>
     */
    @Id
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

    @Column(name = "is_walk_in", nullable = false)
    private boolean isWalkIn = false;

    @Column(name = "recipient_name", length = 120)
    private String recipientName;

    @Column(name = "recipient_phone", length = 20)
    private String recipientPhone;

    @Enumerated(EnumType.STRING)
    @Column(name = "reason", nullable = false, length = 40)
    private FocReason reason = FocReason.OTHER;

    @Column(name = "total_value", nullable = false)
    private Long totalValue = 0L;

    @Column(name = "notes")
    private String notes;

    @Column(name = "given_by_user_id", nullable = false)
    private UUID givenByUserId;

    @Column(name = "given_at", nullable = false)
    private LocalDateTime givenAt = LocalDateTime.now();

    /**
     * Zona (id IANA, mis. {@code Asia/Makassar}) tempat pemberian ini DICATAT — dikirim
     * klien, bukan diturunkan dari provinsi outlet (walk-in tidak punya outlet).
     * {@code givenAt} tetap UTC; ini semata cara menampilkan ulang momen yang sama
     * dengan jam dinding sales.
     */
    @Column(name = "created_tz", nullable = false, length = 64)
    private String createdTz;

    /**
     * Dibatalkan bersama kunjungannya (§7.4) — barangnya diberikan dalam rangka transaksi
     * yang ternyata tidak jadi.
     *
     * <p>{@code docNo} TETAP terpakai: ia deret berurut tanpa lompatan, dan mendaur ulang
     * nomor yang pernah dibacakan ke pemilik toko lebih buruk daripada satu nomor yang
     * berakhir sebagai dokumen batal.</p>
     */
    @Column(name = "canceled_at")
    private LocalDateTime canceledAt;

    @Column(name = "cancel_reason")
    private String cancelReason;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
