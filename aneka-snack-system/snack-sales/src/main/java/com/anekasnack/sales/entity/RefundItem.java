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

/** Baris item refund; kondisi barang retur default SPOILED. */
@Entity
@Table(name = "refund_items", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class RefundItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "refund_id", nullable = false)
    private Refund refund;

    /** FK lintas modul ke products(id) — UUID polos. */
    @Column(name = "product_id", nullable = false)
    private UUID productId;

    @Column(name = "qty", nullable = false)
    private Integer qty;

    @Column(name = "unit_price", nullable = false)
    private Long unitPrice;

    @Enumerated(EnumType.STRING)
    @Column(name = "condition", nullable = false, length = 20)
    private StockCondition condition = StockCondition.SPOILED;

    /** GENERATED ALWAYS AS (qty * unit_price) STORED — dihitung DB. */
    @Column(name = "subtotal", insertable = false, updatable = false)
    private Long subtotal;
}
