package com.anekasnack.stock.entity;

import com.anekasnack.stock.client.StockLocationType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.UUID;

/** Lokasi fisik stok: gudang, van sales, cargo in-transit, atau loket titip cargo. */
@Entity
@Table(name = "stock_locations", schema = "stock")
@Getter
@Setter
@NoArgsConstructor
public class StockLocation {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 30)
    private StockLocationType type;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    /** Diisi bila type=VAN — FK lintas modul ke users(id), UUID polos. */
    @Column(name = "owner_user_id")
    private UUID ownerUserId;

    /**
     * Diisi HANYA bila {@code type = OUTLET} (D2) — identitas lokasi ini adalah outletnya,
     * bukan namanya. Kolom tersendiri, bukan menumpang {@link #ownerUserId}: yang itu
     * menunjuk {@code auth.users}, dan satu kolom yang menunjuk dua tabel berbeda tergantung
     * {@code type} baru ketahuan rusak saat ada yang men-join-nya.
     */
    @Column(name = "outlet_id")
    private UUID outletId;

    /** JSONB bebas, mis. lokasi loket cargo titip (city, no resi). */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "metadata")
    private String metadata;

    @Column(name = "is_active", nullable = false)
    private boolean isActive = true;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
