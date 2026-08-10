package com.anekasnack.master.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Daftar harga BERNAMA, mis. "A · Harga Grosir" (API_CONTRACT §4.6, FR-PRICE-01).
 *
 * <p>Menggantikan harga per pasangan (outlet, produk) yang dulu ada di
 * {@code master.outlet_product_prices}: harga di lapangan ditetapkan per GOLONGAN
 * pelanggan (grosir/eceran), bukan per toko. Model lama memaksa owner menyalin angka
 * yang sama ke puluhan outlet, dan menaikkan harga grosir berarti menyunting setiap
 * outlet satu per satu.</p>
 *
 * <p>Kode unik antar baris AKTIF (partial unique index V001), sama seperti
 * {@link Category} — kode milik price code terhapus boleh dipakai ulang.</p>
 */
@Entity
@Table(name = "price_codes", schema = "master")
@SQLDelete(sql = "UPDATE master.price_codes SET deleted_at = NOW() WHERE id = ?")
@SQLRestriction("deleted_at IS NULL")
@Getter
@Setter
@NoArgsConstructor
public class PriceCode {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /** Kode pendek yang dipakai owner menyebut daftar ini, mis. "A" atau "GROSIR". */
    @Column(name = "code", nullable = false, length = 10)
    private String code;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "description")
    private String description;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;
}
