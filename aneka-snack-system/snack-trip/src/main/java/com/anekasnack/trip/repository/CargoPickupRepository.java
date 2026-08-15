package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.CargoPickup;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

/** Kejadian pengambilan cargo di loket (API_CONTRACT §6.2). */
public interface CargoPickupRepository extends JpaRepository<CargoPickup, UUID> {
}
