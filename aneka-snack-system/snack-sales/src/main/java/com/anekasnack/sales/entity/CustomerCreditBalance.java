package com.anekasnack.sales.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Saldo kredit outlet dari refund CREDIT (R-08), dipakai mengurangi
 * tagihan di trip berikutnya; satu baris per outlet.
 * Kolom last_updated_at di-maintain service, bukan trigger V003.
 */
@Entity
@Table(name = "customer_credit_balances", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class CustomerCreditBalance {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /** FK lintas modul ke outlets(id) — UUID polos, unik. */
    @Column(name = "outlet_id", nullable = false)
    private UUID outletId;

    @Column(name = "balance", nullable = false)
    private Long balance = 0L;

    @Column(name = "last_updated_at", nullable = false)
    private LocalDateTime lastUpdatedAt = LocalDateTime.now();
}
