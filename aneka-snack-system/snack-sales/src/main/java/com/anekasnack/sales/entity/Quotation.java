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
 * Quotation / Surat Jalan (doc_no SI-MMyy-NNNNNN).
 * Konsinyasi: PENDING sampai di-balance; direct sale/walk-in: langsung SUCCESS.
 * Walk-in: outlet_id NULL + is_walk_in TRUE (CHECK constraint di DDL).
 */
@Entity
@Table(name = "quotations", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class Quotation {

    /**
     * <b>DITETAPKAN, bukan digenerate Hibernate</b> (21 Agu 2026) — pola yang sama dengan
     * {@code Activity}: dokumen ini boleh lahir OFFLINE, dan yang menunjuknya (kuitansi
     * menunjuk invoice, balance menunjuk quotation) harus punya sesuatu untuk ditunjuk pada
     * detik dokumennya dicatat — bukan setelah antreannya terkirim.
     *
     * <p>Service yang menetapkannya: id kiriman klien bila ada, {@code UUID.randomUUID()}
     * bila tidak. Id yang sudah terpakai dibalas 409 {@code DUPLICATE_RESOURCE}.</p>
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

    /**
     * POTRET nama pembeli saat dokumen terbit — dua peran tergantung {@link #isWalkIn}.
     *
     * <p>Pada walk-in ia SATU-SATUNYA identitas dokumen ({@code outletId} null). Pada slip
     * outlet ia salinan nama toko pada saat transaksi: sengaja beku, supaya dokumen lama
     * tetap menyebut toko yang benar-benar bertransaksi walau outletnya kelak berganti
     * nama atau di-soft-delete.</p>
     *
     * <p><b>Bukan sumber nama yang BERLAKU.</b> Layar yang ingin nama terkini membacanya
     * lewat {@code OutletClient} — dua sumber untuk satu fakta hanya aman selama yang
     * satu jelas-jelas arsip.</p>
     *
     * <p>200 menyamai {@code master.outlets.name}: lebih pendek berarti outlet bernama
     * panjang menggagalkan penyisipan di database, yakni 500 tanpa keterangan.</p>
     */
    @Column(name = "customer_name", length = 200)
    private String customerName;

    @Column(name = "customer_phone", length = 20)
    private String customerPhone;

    @Column(name = "is_walk_in", nullable = false)
    private boolean isWalkIn = false;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private QuotationStatus status = QuotationStatus.PENDING;

    @Column(name = "is_returned", nullable = false)
    private boolean isReturned = false;

    @Column(name = "subtotal", nullable = false)
    private Long subtotal = 0L;

    @Column(name = "notes")
    private String notes;

    @Column(name = "created_by_user_id", nullable = false)
    private UUID createdByUserId;

    /**
     * Kapan slip ini di-VOID; {@code null} selama belum. Bersama {@link #voidedByUserId} ia
     * ditegakkan CHECK constraint: {@code VOID} tanpa jejak waktu MUSTAHIL tersimpan.
     *
     * <p>Ditambahkan bersama {@code Invoice.voidedAt} (5 Sep 2026) walau yang benar-benar
     * dibutuhkan laporan umur piutang hanyalah milik invoice. Sebabnya: keduanya di-VOID
     * pada transaksi yang SAMA oleh {@code ActivityCancelServiceImpl}, dan slip yang
     * kehilangan jejak waktunya membuat pasangan dokumen itu tak bisa lagi dibaca
     * berdampingan — yang satu bisa menjawab "kapan", yang satu tidak, pada pembatalan yang
     * sama persis.</p>
     */
    @Column(name = "voided_at")
    private LocalDateTime voidedAt;

    /** FK lintas modul ke users(id) — UUID polos. */
    @Column(name = "voided_by_user_id")
    private UUID voidedByUserId;

    @Column(name = "void_reason")
    private String voidReason;

    /**
     * Zona (id IANA, mis. {@code Asia/Makassar}) tempat dokumen ini DIBUAT — dikirim
     * klien, bukan diturunkan dari provinsi outlet (walk-in tidak punya outlet).
     * {@code createdAt} tetap UTC; ini semata cara menampilkan ulang momen yang sama
     * dengan jam dinding sales.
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
