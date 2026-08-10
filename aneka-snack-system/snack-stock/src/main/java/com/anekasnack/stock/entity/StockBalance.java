package com.anekasnack.stock.entity;

import com.anekasnack.stock.client.StockCondition;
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
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Saldo stok agregat per (product, location, condition) — unik.
 * Selalu dimutasi via StockMovementService, tidak langsung (DB_SCHEMA §11.2).
 */
@Entity
@Table(name = "stock_balances", schema = "stock")
@Getter
@Setter
@NoArgsConstructor
public class StockBalance {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /** FK lintas modul ke products(id) — UUID polos. */
    @Column(name = "product_id", nullable = false)
    private UUID productId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "location_id", nullable = false)
    private StockLocation location;

    @Enumerated(EnumType.STRING)
    @Column(name = "condition", nullable = false, length = 20)
    private StockCondition condition;

    /** Non-negative, dijaga CHECK constraint + validasi service (error 422). */
    @Column(name = "qty", nullable = false)
    private Integer qty;

    @Column(name = "last_movement_at")
    private LocalDateTime lastMovementAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
