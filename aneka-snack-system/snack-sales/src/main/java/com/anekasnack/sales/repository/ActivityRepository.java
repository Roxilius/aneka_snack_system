package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.Activity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.UUID;

/**
 * Kunjungan sales ke outlet — SISI BACA saja (API_CONTRACT §7). Check-in/checkout
 * dilakukan aplikasi mobile, bukan layar back-office.
 */
public interface ActivityRepository extends JpaRepository<Activity, UUID> {

    /**
     * Riwayat kunjungan satu outlet, terbaru dulu.
     *
     * <p>Kunjungan CANCELED ikut: pembatalan adalah bagian dari riwayat lapangan yang
     * justru perlu dilihat owner (sales datang tapi toko tutup), bukan baris rusak
     * yang pantas disembunyikan. Layar yang membedakannya lewat status.</p>
     */
    @Query("select a from Activity a where a.outletId = :outletId order by a.checkInAt desc")
    Page<Activity> findByOutletId(@Param("outletId") UUID outletId, Pageable pageable);
}
