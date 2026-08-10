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

import java.util.UUID;

/** Baris hitung fisik per (product, condition) dalam satu opname. */
@Entity
@Table(name = "stock_opname_items", schema = "stock")
@Getter
@Setter
@NoArgsConstructor
public class StockOpnameItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "opname_id", nullable = false)
    private StockOpname opname;

    /** FK lintas modul ke products(id) — UUID polos. */
    @Column(name = "product_id", nullable = false)
    private UUID productId;

    @Enumerated(EnumType.STRING)
    @Column(name = "condition", nullable = false, length = 20)
    private StockCondition condition;

    @Column(name = "system_qty", nullable = false)
    private Integer systemQty;

    @Column(name = "actual_qty", nullable = false)
    private Integer actualQty;

    /** GENERATED ALWAYS AS (actual_qty - system_qty) STORED — dihitung DB. */
    @Column(name = "discrepancy", insertable = false, updatable = false)
    private Integer discrepancy;

    @Column(name = "notes")
    private String notes;
}
