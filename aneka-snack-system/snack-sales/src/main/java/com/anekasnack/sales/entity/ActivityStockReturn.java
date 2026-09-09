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
 * Retur stok saat balance stock konsinyasi: barang tak laku kembali ke van,
 * dipilah per kondisi (qty_good / qty_obbf / qty_spoiled).
 */
@Entity
@Table(name = "activity_stock_returns", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class ActivityStockReturn {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "activity_id", nullable = false)
    private Activity activity;

    /** FK virtual ke quotations(id) yang di-balance — tanpa constraint di DDL. */
    @Column(name = "quotation_id")
    private UUID quotationId;

    /** FK lintas modul ke products(id) — UUID polos. */
    @Column(name = "product_id", nullable = false)
    private UUID productId;

    @Column(name = "qty_good", nullable = false)
    private Integer qtyGood = 0;

    @Column(name = "qty_obbf", nullable = false)
    private Integer qtyObbf = 0;

    @Column(name = "qty_spoiled", nullable = false)
    private Integer qtySpoiled = 0;

    @Column(name = "notes")
    private String notes;

    /**
     * Dibatalkan bersama kunjungannya (§7.4). Barisnya TIDAK dihapus: gerakan stok
     * pembaliknya menunjuk kejadian yang harus tetap bisa dibaca kembali, dan riwayat yang
     * barisnya lenyap membuat opname menemukan selisih tanpa dokumen yang menjelaskannya.
     */
    @Column(name = "canceled_at")
    private LocalDateTime canceledAt;

    @Column(name = "cancel_reason")
    private String cancelReason;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
