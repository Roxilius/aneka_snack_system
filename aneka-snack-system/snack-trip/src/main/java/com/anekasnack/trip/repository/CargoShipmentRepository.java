package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.CargoShipment;
import com.anekasnack.trip.entity.CargoShipmentStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

/** Kiriman cargo (API_CONTRACT §6.2). */
public interface CargoShipmentRepository extends JpaRepository<CargoShipment, UUID> {

    /** Daftar berfilter; selaras {@code idx_cargo_shipments_trip_status} (V009). */
    @Query("""
            select c from CargoShipment c
            where (:tripId is null or c.trip.id = :tripId)
              and (:status is null or c.status = :status)
            order by c.shippedAt desc
            """)
    Page<CargoShipment> search(@Param("tripId") UUID tripId,
                               @Param("status") CargoShipmentStatus status,
                               Pageable pageable);

    /**
     * Kunci kiriman sebelum mengubah statusnya — dua permintaan pickup yang tiba
     * bersamaan sama-sama membaca {@code IN_TRANSIT} lalu sama-sama memindahkan stok,
     * sehingga van menerima barang dua kali dari kiriman yang cuma sekali dikirim.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from CargoShipment c where c.id = :id")
    Optional<CargoShipment> findForUpdate(@Param("id") UUID id);
}
