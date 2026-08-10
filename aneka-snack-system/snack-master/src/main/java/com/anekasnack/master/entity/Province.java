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
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Provinsi — data referensi untuk {@link Outlet} (V001).
 *
 * <p>Sengaja TANPA {@code @SQLDelete}/{@code @SQLRestriction}, berbeda dari master
 * lain di modul ini: outlet menunjuknya lewat FK {@code NOT NULL}, jadi provinsi yang
 * "hilang" akan membuat outlet lama kehilangan alamatnya. Yang berhenti dipakai cukup
 * di-set {@code isActive = false} — ia lenyap dari dropdown tapi tetap terbaca pada
 * outlet yang sudah terlanjur memakainya.</p>
 */
@Entity
@Table(name = "provinces", schema = "master")
@Getter
@Setter
@NoArgsConstructor
public class Province {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /** Kode wilayah BPS, mis. "11" = Aceh. Unik. */
    @Column(name = "code", nullable = false, length = 2)
    private String code;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "is_active", nullable = false)
    private boolean isActive = true;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
