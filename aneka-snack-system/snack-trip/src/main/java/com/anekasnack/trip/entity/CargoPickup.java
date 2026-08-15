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

import java.time.LocalDateTime;
import java.util.UUID;

/** Kejadian sales mengambil kiriman cargo di loket tujuan. */
@Entity
@Table(name = "cargo_pickups", schema = "trip")
@Getter
@Setter
@NoArgsConstructor
public class CargoPickup {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "shipment_id", nullable = false)
    private CargoShipment shipment;

    @Column(name = "picked_at", nullable = false)
    private LocalDateTime pickedAt = LocalDateTime.now();

    @Column(name = "notes")
    private String notes;

    @Column(name = "created_by_user_id", nullable = false)
    private UUID createdByUserId;

    /**
     * Zona (id IANA) tempat pengambilan ini DICATAT — dikirim klien sales.
     * {@code pickedAt} tetap UTC. Movement OUT cargo → IN van mewarisi zona di sini,
     * bukan zona pengirimannya: barang diambil di loket kota tujuan, yang justru paling
     * mungkin berbeda zona dari gudang yang mengirim.
     */
    @Column(name = "created_tz", nullable = false, length = 64)
    private String createdTz;
}
