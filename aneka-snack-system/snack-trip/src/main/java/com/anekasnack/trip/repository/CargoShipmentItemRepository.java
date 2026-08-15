package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.CargoShipmentItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Baris packing list kiriman cargo. */
public interface CargoShipmentItemRepository extends JpaRepository<CargoShipmentItem, UUID> {

    /** Item SEHALAMAN sekaligus lewat {@code IN} — anti N+1 saat merakit daftar. */
    List<CargoShipmentItem> findByShipmentIdIn(Collection<UUID> shipmentIds);
}
