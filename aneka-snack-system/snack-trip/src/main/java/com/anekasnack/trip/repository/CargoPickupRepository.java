package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.CargoPickup;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Kejadian pengambilan cargo di loket (API_CONTRACT §6.2). */
public interface CargoPickupRepository extends JpaRepository<CargoPickup, UUID> {

    /**
     * Pengambilan untuk kiriman SEHALAMAN sekaligus lewat {@code IN} — anti N+1 saat
     * merakit daftar, pola yang sama dengan
     * {@link CargoShipmentItemRepository#findByShipmentIdIn}.
     */
    List<CargoPickup> findByShipmentIdIn(Collection<UUID> shipmentIds);
}
