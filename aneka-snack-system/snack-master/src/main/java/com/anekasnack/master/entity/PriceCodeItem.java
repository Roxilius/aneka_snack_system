package com.anekasnack.master.entity;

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
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Satu harga produk di dalam sebuah price code (API_CONTRACT §4.6).
 *
 * <p>Isi sebuah price code SENGAJA boleh sebagian: produk yang tidak punya baris di
 * sini memakai {@code products.base_price}. Tanpa aturan itu, setiap produk baru
 * menciptakan pekerjaan di semua price code sekaligus, dan yang terlewat jadi lubang
 * senyap.</p>
 *
 * <p>TANPA {@code deleted_at} maupun dimensi waktu: penghapusan item memang keras
 * (kembali ke harga dasar), dan riwayat/penjadwalan harga di luar cakupan — invoice
 * lama sudah menyimpan harganya sendiri.</p>
 */
@Entity
@Table(name = "price_code_items", schema = "master")
@Getter
@Setter
@NoArgsConstructor
public class PriceCodeItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "price_code_id", nullable = false)
    private PriceCode priceCode;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    /** Rupiah utuh (integer) — keputusan terkunci, tidak pernah desimal. */
    @Column(name = "price", nullable = false)
    private Long price;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
