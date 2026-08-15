package com.anekasnack.stock.entity;

import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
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

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Ledger pergerakan stok — append-only, single source of truth
 * (mutasi stock_balances selalu lewat StockMovementService, DB_SCHEMA §11.2).
 */
@Entity
@Table(name = "stock_movements", schema = "stock")
@Getter
@Setter
@NoArgsConstructor
public class StockMovement {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /** FK lintas modul ke products(id) — UUID polos. */
    @Column(name = "product_id", nullable = false)
    private UUID productId;

    /** Null untuk IN dari produksi. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "from_location_id")
    private StockLocation fromLocation;

    /** Null untuk OUT final (loss/penjualan keluar sistem). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "to_location_id")
    private StockLocation toLocation;

    @Column(name = "qty", nullable = false)
    private Integer qty;

    @Enumerated(EnumType.STRING)
    @Column(name = "condition", nullable = false, length = 20)
    private StockCondition condition;

    @Enumerated(EnumType.STRING)
    @Column(name = "movement_type", nullable = false, length = 20)
    private StockMovementType movementType;

    @Enumerated(EnumType.STRING)
    @Column(name = "ref_type", nullable = false, length = 30)
    private StockMovementRef refType;

    /** FK virtual ke entity sumber (quotation, shipment, dll) — tanpa constraint. */
    @Column(name = "ref_id")
    private UUID refId;

    /**
     * Nomor dokumen sumber (mis. PB-0726-000009). DIDENORMALISASI dari dokumen
     * penyebab saat movement dibuat: dokumen itu tersebar di beberapa modul
     * (production_batches, stock_opnames, invoices), jadi me-resolve-nya saat baca
     * berarti join lintas modul + N+1 pada layar riwayat. Null untuk movement
     * manual, yang memang tidak punya dokumen.
     */
    @Column(name = "doc_no", length = 30)
    private String docNo;

    @Column(name = "notes")
    private String notes;

    @Column(name = "created_by_user_id", nullable = false)
    private UUID createdByUserId;

    /**
     * Zona (id IANA, mis. {@code Asia/Makassar}) tempat mutasi ini DIBUAT — perpindahan
     * stok terjadi di mana saja (van loading, cargo pickup di lapangan), bukan selalu di
     * gudang pusat. Mutasi yang lahir sebagai efek samping dokumen lain MEWARISI zona
     * dokumen induknya, bukan membaca zona server (yang selalu UTC).
     */
    @Column(name = "created_tz", nullable = false, length = 64)
    private String createdTz;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
