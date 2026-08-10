package com.anekasnack.sales.entity;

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

import java.util.UUID;

/** Baris swap 1:1 — qty unit masuk (returnedCondition) = qty GOOD keluar. */
@Entity
@Table(name = "swap_items", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class SwapItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "swap_id", nullable = false)
    private Swap swap;

    /** FK lintas modul ke products(id) — UUID polos. */
    @Column(name = "product_id", nullable = false)
    private UUID productId;

    @Column(name = "qty", nullable = false)
    private Integer qty;

    /** Kondisi barang yang MASUK van (yang keluar selalu GOOD). */
    @Enumerated(EnumType.STRING)
    @Column(name = "returned_condition", nullable = false, length = 20)
    private StockCondition returnedCondition;
}
