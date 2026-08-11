package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.entity.TripStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Repository trip. Untuk saat ini hanya melayani {@code TripClient} (sisi TULIS modul
 * trip belum digarap — TECH_DEBT T-2).
 *
 * <p>{@code route_id} disaring sebagai UUID polos, bukan lewat join ke
 * {@code master.routes}: FK lintas modul sengaja dilepas (PDD §2.4.2), dan menariknya
 * sebagai join justru melanggar batas yang dijaga {@code ArchitectureTest}.
 * Index {@code idx_trips_route} (V009) yang menopang keduanya.</p>
 */
public interface TripRepository extends JpaRepository<Trip, UUID> {

    /**
     * Derived query, BUKAN {@code select count(t) > 0}: Spring Data menghasilkan
     * {@code LIMIT 1} sehingga guard hapus berhenti pada trip pertama yang ditemukan
     * alih-alih menghitung seluruh trip rute itu.
     */
    boolean existsByRouteIdAndStatusIn(UUID routeId, Collection<TripStatus> statuses);

    /**
     * Jumlah trip per rute untuk SEHALAMAN sekaligus (anti N+1) — satu query
     * {@code group by}, bukan satu query per baris daftar rute.
     *
     * <p>Rute tanpa trip aktif tidak muncul sebagai baris hasil (itulah sifat
     * {@code group by}); pemanggil yang menerjemahkan absen menjadi nol.</p>
     */
    @Query("""
            select new com.anekasnack.trip.repository.RouteTripCount(t.routeId, count(t))
            from Trip t
            where t.routeId in :routeIds and t.status in :statuses
            group by t.routeId
            """)
    List<RouteTripCount> countByRouteIds(@Param("routeIds") Collection<UUID> routeIds,
                                         @Param("statuses") Collection<TripStatus> statuses);

    /**
     * Jumlah trip pada sebuah status — dipakai KPI "Trip Aktif" (API_CONTRACT §14.1)
     * dengan {@code IN_PROGRESS}.
     *
     * <p>Statusnya PARAMETER, bukan ditanam di query: dua pertanyaan berbeda di modul ini
     * memakai himpunan status yang berbeda ("aktif" untuk guard hapus rute =
     * PLANNED+IN_PROGRESS; "sedang berjalan" untuk dashboard = IN_PROGRESS saja), dan
     * menanam salah satunya di sini akan membuat pemanggil berikutnya mengira sudah
     * memilih ketika sebenarnya tidak.</p>
     */
    long countByStatus(TripStatus status);
}
