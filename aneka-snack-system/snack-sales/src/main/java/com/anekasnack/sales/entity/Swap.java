package com.anekasnack.sales.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Tukar barang (swap) atas retur direct-sale yang sudah dibayar — 1:1,
 * nol uang, foto wajib, invoice asal tak berubah (amandemen 19 Jul,
 * DB_SCHEMA §3.12.4). Per item: movement IN van (returnedCondition) + OUT van (GOOD).
 */
@Entity
@Table(name = "swaps", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class Swap {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "invoice_id", nullable = false)
    private Invoice invoice;

    /** FK lintas modul ke outlets(id) — UUID polos. */
    @Column(name = "outlet_id", nullable = false)
    private UUID outletId;

    /** FK lintas modul ke trips(id) — UUID polos. */
    @Column(name = "trip_id", nullable = false)
    private UUID tripId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "activity_id")
    private Activity activity;

    @Column(name = "notes")
    private String notes;

    @Column(name = "created_by_user_id", nullable = false)
    private UUID createdByUserId;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
