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

    /**
     * Daftar berfilter; selaras {@code idx_cargo_shipments_trip_status} (V009).
     *
     * <p>{@code salesUserId} adalah penyaring KEPEMILIKAN, bukan penyaring biasa: ia
     * diisi id dari token untuk pemanggil yang hanya memegang {@code cargo:read_own},
     * dan {@code null} untuk pemegang {@code cargo:read} (owner &amp; gudang melihat
     * semua). Ia menyempit BERSAMA {@code tripId}, tak pernah menggantikannya —
     * {@code tripId} milik orang lain karena itu berbalas halaman kosong, bukan isi
     * trip itu.</p>
     *
     * <p>Indeksnya tetap terpakai: penyaring pemilik menempel pada {@code trip}, dan
     * {@code idx_cargo_shipments_trip_status(trip_id, status)} tetap jadi jalan masuk
     * ke {@code cargo_shipments} lewat {@code trip_id} — baik saat {@code tripId}
     * disebut maupun saat perencana menjalankan join dari sisi {@code trips} yang
     * sudah tersaring pemiliknya.</p>
     */
    @Query("""
            select c from CargoShipment c
            where (:tripId is null or c.trip.id = :tripId)
              and (:salesUserId is null or c.trip.salesUserId = :salesUserId)
              and (:status is null or c.status = :status)
            order by c.shippedAt desc
            """)
    Page<CargoShipment> search(@Param("tripId") UUID tripId,
                               @Param("salesUserId") UUID salesUserId,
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
