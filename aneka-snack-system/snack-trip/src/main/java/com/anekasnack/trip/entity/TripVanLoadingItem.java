package com.anekasnack.trip.entity;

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

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Baris packing list van loading — satu kardus/plastik per baris (amandemen
 * 19 Jul); boleh multi-baris per produk (isi kardus variatif). qty = pcs.
 */
@Entity
@Table(name = "trip_van_loading_items", schema = "trip")
@Getter
@Setter
@NoArgsConstructor
public class TripVanLoadingItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "loading_id", nullable = false)
    private TripVanLoading loading;

    /** Label kemasan opsional, mis. "Kardus A". */
    @Column(name = "package_label", length = 50)
    private String packageLabel;

    @Enumerated(EnumType.STRING)
    @Column(name = "package_type", nullable = false, length = 20)
    private PackageType packageType = PackageType.KARDUS;

    /** FK lintas modul ke products(id) — UUID polos. */
    @Column(name = "product_id", nullable = false)
    private UUID productId;

    /** Jumlah dalam pcs. */
    @Column(name = "qty", nullable = false)
    private Integer qty;

    @Enumerated(EnumType.STRING)
    @Column(name = "condition", nullable = false, length = 20)
    private StockCondition condition = StockCondition.GOOD;

    /** Berat baris (kg), opsional — referensi logistik. */
    @Column(name = "weight_kg", precision = 10, scale = 3)
    private BigDecimal weightKg;
}
