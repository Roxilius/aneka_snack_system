package com.anekasnack.trip.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

/** Rekap penutupan trip (doc_no TR-MMyy-NNNNNN), satu per trip. */
@Entity
@Table(name = "trip_closures", schema = "trip")
@Getter
@Setter
@NoArgsConstructor
public class TripClosure {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "doc_no", nullable = false, length = 20)
    private String docNo;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "trip_id", nullable = false)
    private Trip trip;

    @Column(name = "total_sales", nullable = false)
    private Long totalSales = 0L;

    @Column(name = "total_cash_collected", nullable = false)
    private Long totalCashCollected = 0L;

    @Column(name = "total_transfer_collected", nullable = false)
    private Long totalTransferCollected = 0L;

    @Column(name = "total_outstanding_receivable", nullable = false)
    private Long totalOutstandingReceivable = 0L;

    @Column(name = "total_expense", nullable = false)
    private Long totalExpense = 0L;

    /** Kas yang disetor sales ke owner saat pulang. */
    @Column(name = "cash_deposited", nullable = false)
    private Long cashDeposited = 0L;

    @Column(name = "notes")
    private String notes;

    @Column(name = "closed_by_user_id", nullable = false)
    private UUID closedByUserId;

    /**
     * Zona (id IANA, mis. {@code Asia/Makassar}) tempat trip ini DITUTUP — dikirim
     * klien. {@code closedAt} tetap UTC; ini semata cara menampilkan ulang momen yang
     * sama dengan jam dinding sales, yang menutup trip di tempat dia berada.
     */
    @Column(name = "created_tz", nullable = false, length = 64)
    private String createdTz;

    @Column(name = "closed_at", nullable = false)
    private LocalDateTime closedAt = LocalDateTime.now();

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
