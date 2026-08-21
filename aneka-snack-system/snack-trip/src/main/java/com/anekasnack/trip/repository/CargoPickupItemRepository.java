package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.CargoPickupItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Baris jumlah terima sebuah pengambilan cargo. */
public interface CargoPickupItemRepository extends JpaRepository<CargoPickupItem, UUID> {

    /** Item SEHALAMAN sekaligus lewat {@code IN} — anti N+1 saat merakit daftar. */
    List<CargoPickupItem> findByPickupIdIn(Collection<UUID> pickupIds);
}
