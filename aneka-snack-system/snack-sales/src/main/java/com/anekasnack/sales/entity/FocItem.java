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

/** Baris item FOC; unit_price = snapshot untuk menghitung nilai FOC. */
@Entity
@Table(name = "foc_items", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class FocItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "foc_transaction_id", nullable = false)
    private FocTransaction focTransaction;

    /** FK lintas modul ke products(id) — UUID polos. */
    @Column(name = "product_id", nullable = false)
    private UUID productId;

    @Column(name = "qty", nullable = false)
    private Integer qty;

    @Column(name = "unit_price", nullable = false)
    private Long unitPrice;

    /** GENERATED ALWAYS AS (qty * unit_price) STORED — dihitung DB. */
    @Column(name = "subtotal", insertable = false, updatable = false)
    private Long subtotal;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
