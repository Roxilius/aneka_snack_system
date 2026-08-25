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

/**
 * Foto bukti perhitungan sisa titipan di rak (§9.1) — OPSIONAL.
 *
 * <p><b>Ia menunjuk PASANGAN (kunjungan, slip), bukan satu id dokumen</b>, dan itu bukan
 * kelalaian penamaan. Balance stock memang tidak punya baris dokumen sendiri: satu balance
 * adalah sekumpulan baris {@link ActivityStockReturn} yang dikelompokkan per
 * {@code (activity_id, quotation_id)} — lihat {@code BalanceStockDocumentRow}.
 * Menggantungkan foto pada salah satu baris produknya akan membuat foto rak menempel pada
 * produk yang kebetulan terdaftar pertama, dan ikut hilang bila produk itu kelak
 * dikeluarkan dari perhitungan.</p>
 */
@Entity
@Table(name = "balance_stock_photos", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class BalanceStockPhoto {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "activity_id", nullable = false)
    private Activity activity;

    /** FK virtual ke quotations(id) — tanpa constraint di DDL, sama dengan tabel induknya. */
    @Column(name = "quotation_id")
    private UUID quotationId;

    @Column(name = "photo_url", nullable = false, length = 500)
    private String photoUrl;

    @Column(name = "caption", length = 200)
    private String caption;

    @Column(name = "captured_at", nullable = false)
    private LocalDateTime capturedAt = LocalDateTime.now();

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
