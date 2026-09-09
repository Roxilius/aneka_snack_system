package com.anekasnack.master.entity;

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
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Outlet/toko pelanggan B2B.
 *
 * <p>Outlet buatan sales lahir {@code ACTIVE} dan langsung bisa bertransaksi — persetujuan
 * owner DICABUT 2 Sep 2026, alasannya di {@link OutletStatus}.</p>
 */
@Entity
@Table(name = "outlets", schema = "master")
@SQLDelete(sql = "UPDATE master.outlets SET deleted_at = NOW() WHERE id = ?")
@SQLRestriction("deleted_at IS NULL")
@Getter
@Setter
@NoArgsConstructor
public class Outlet {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "code", length = 20)
    private String code;

    @Column(name = "name", nullable = false, length = 200)
    private String name;

    @Column(name = "address", nullable = false)
    private String address;

    @Column(name = "city", nullable = false, length = 100)
    private String city;

    /** Master referensi (V001) — dulu teks bebas, lihat catatan pada {@link Province}. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "province_id", nullable = false)
    private Province province;

    /**
     * Daftar harga yang dipakai outlet ini (§4.6). NULLABLE secara desain: kosong
     * berarti SELURUH produk memakai {@code products.base_price}. Outlet yang
     * didaftarkan sales lahir tanpa code; owner menetapkannya belakangan.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "price_code_id")
    private PriceCode priceCode;

    @Column(name = "contact_person", length = 100)
    private String contactPerson;

    @Column(name = "contact_phone", length = 20)
    private String contactPhone;

    /**
     * Termin pembayaran, HARI (D3, 21 Agu 2026) — sumber {@code due_date} invoice: dokumen
     * turunan MEWARISINYA saat terbit, bukan menghitungnya dari aturan global.
     *
     * <p>0 sah dan berarti tunai (jatuh tempo hari itu juga). Bukan nullable: termin yang
     * "tidak diketahui" akan diterjemahkan pemanggil menjadi nol atau menjadi
     * tanpa-jatuh-tempo, dan keduanya tebakan yang tampak seperti data.</p>
     */
    @Column(name = "payment_term_days", nullable = false)
    private Integer paymentTermDays = 60;

    @Column(name = "latitude", precision = 10, scale = 7)
    private BigDecimal latitude;

    @Column(name = "longitude", precision = 10, scale = 7)
    private BigDecimal longitude;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private OutletStatus status = OutletStatus.ACTIVE;

    /**
     * FK lintas modul ke users(id) — UUID polos (PDD §2.4.2).
     *
     * <p><b>TETAP ada meski persetujuan dicabut.</b> Ketiga kolom {@code approved_*} ikut
     * hilang bersama alurnya, tetapi jejak siapa yang mendaftarkan tidak: ia satu-satunya
     * cara menelusuri outlet yang datanya keliru kembali ke orang yang mengetiknya.</p>
     */
    @Column(name = "created_by_user_id", nullable = false)
    private UUID createdByUserId;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;
}
