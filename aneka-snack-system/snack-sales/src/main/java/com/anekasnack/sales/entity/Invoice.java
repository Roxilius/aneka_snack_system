package com.anekasnack.sales.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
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
 * Invoice (doc_no IN-MMyy-NNNNNN), satu per quotation.
 * paid_amount di-update oleh alokasi receipt FIFO oldest-first (API §8.5).
 */
@Entity
@Table(name = "invoices", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class Invoice {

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

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "quotation_id", nullable = false)
    private Quotation quotation;

    /** FK lintas modul ke outlets(id) — UUID polos; null bila walk-in. */
    @Column(name = "outlet_id")
    private UUID outletId;

    /** FK lintas modul ke trips(id) — UUID polos. */
    @Column(name = "trip_id", nullable = false)
    private UUID tripId;

    @Column(name = "total_amount", nullable = false)
    private Long totalAmount;

    @Column(name = "paid_amount", nullable = false)
    private Long paidAmount = 0L;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private InvoiceStatus status = InvoiceStatus.UNPAID;

    @Column(name = "issued_at", nullable = false)
    private LocalDateTime issuedAt = LocalDateTime.now();

    /** Jatuh tempo; NULL = cash/walk-in (default 14 hari dari system_settings). */
    @Column(name = "due_date")
    private LocalDate dueDate;

    @Column(name = "notes")
    private String notes;

    @Column(name = "created_by_user_id", nullable = false)
    private UUID createdByUserId;

    /**
     * Zona (id IANA, mis. {@code Asia/Makassar}) tempat dokumen ini DIBUAT — dikirim
     * klien, bukan diturunkan dari provinsi outlet (walk-in tidak punya outlet).
     * {@code issuedAt} tetap UTC; ini semata cara menampilkan ulang momen yang sama
     * dengan jam dinding sales — jam yang sama pula yang tercetak di struk pelanggan.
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
