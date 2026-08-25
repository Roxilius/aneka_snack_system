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
 * Foto bukti barang yang diserahkan lewat stock in slip (§8.1) — OPSIONAL.
 *
 * <p><b>Opsional dengan sengaja</b>, berbeda dari {@link FocPhoto} yang wajib. Slip adalah
 * dokumen yang sah tanpa foto; menahannya berarti barang yang benar-benar diserahkan tidak
 * tercatat sama sekali hanya karena kamera perangkat bermasalah.</p>
 */
@Entity
@Table(name = "quotation_photos", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class QuotationPhoto {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "quotation_id", nullable = false)
    private Quotation quotation;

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
