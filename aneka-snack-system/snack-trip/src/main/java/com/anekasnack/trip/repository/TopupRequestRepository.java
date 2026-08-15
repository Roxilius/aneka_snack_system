package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.TopupRequest;
import com.anekasnack.trip.entity.TopupRequestStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Permintaan top-up (API_CONTRACT §6.3). */
public interface TopupRequestRepository extends JpaRepository<TopupRequest, UUID> {

    /** Daftar berfilter; selaras {@code idx_topup_requests_trip_status} (V009). */
    @Query("""
            select r from TopupRequest r
            where (:tripId is null or r.trip.id = :tripId)
              and (:status is null or r.status = :status)
            order by r.createdAt desc
            """)
    Page<TopupRequest> search(@Param("tripId") UUID tripId,
                              @Param("status") TopupRequestStatus status,
                              Pageable pageable);

    /**
     * Kunci permintaan sebelum mengubah statusnya — memenuhi (lewat cargo) dan menolak
     * adalah dua jalur berbeda yang bisa tiba bersamaan, dan yang kalah harus melihat
     * status yang sudah berubah, bukan status basi yang dibacanya lebih dulu.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from TopupRequest r where r.id = :id")
    Optional<TopupRequest> findForUpdate(@Param("id") UUID id);

    /**
     * Permintaan yang dipenuhi oleh sekumpulan kiriman — dipakai daftar cargo untuk
     * menampilkan "kiriman ini menjawab permintaan mana".
     *
     * <p>Satu query {@code IN} untuk seluruh halaman. Versi yang memindai seluruh tabel
     * lalu menyaring di Java akan tampak benar selamanya di data seed dan mulai
     * memperlambat daftar begitu permintaan menumpuk.</p>
     */
    List<TopupRequest> findByCargoShipmentIdIn(Collection<UUID> shipmentIds);
}
