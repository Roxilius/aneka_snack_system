package com.anekasnack.trip.entity;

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

/** Sesi muat barang gudang → van; men-set trip ke IN_PROGRESS (API §6.1). */
@Entity
@Table(name = "trip_van_loadings", schema = "trip")
@Getter
@Setter
@NoArgsConstructor
public class TripVanLoading {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "trip_id", nullable = false)
    private Trip trip;

    @Column(name = "loaded_at", nullable = false)
    private LocalDateTime loadedAt = LocalDateTime.now();

    @Column(name = "notes")
    private String notes;

    @Column(name = "created_by_user_id", nullable = false)
    private UUID createdByUserId;

    /**
     * Zona (id IANA, mis. {@code Asia/Makassar}) tempat muat van ini DICATAT — dikirim
     * klien gudang. {@code loadedAt} tetap UTC. Setiap movement TRANSFER yang lahir dari
     * dokumen ini MEWARISI zona di sini, bukan membacanya dari server: server berjalan
     * di UTC, sehingga membacanya di sana membuat mutasi tampil meleset dari packing
     * list yang melahirkannya.
     */
    @Column(name = "created_tz", nullable = false, length = 64)
    private String createdTz;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
