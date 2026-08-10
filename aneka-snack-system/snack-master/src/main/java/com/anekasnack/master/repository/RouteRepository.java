package com.anekasnack.master.repository;

import com.anekasnack.master.entity.Route;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

/** @SQLRestriction pada Route otomatis menyaring baris ter-soft-delete. */
public interface RouteRepository extends JpaRepository<Route, UUID> {

    /**
     * Cek duplikat nama antar baris AKTIF — cerminan partial unique index
     * {@code uq_routes_name_active} (V005).
     *
     * <p>Dicek di service juga, bukan hanya dibiarkan menabrak constraint: pelanggaran
     * constraint keluar sebagai 500 tanpa nama field, sementara owner butuh tahu bahwa
     * yang bentrok adalah NAMA rutenya (409 {@code DUPLICATE_RESOURCE}).</p>
     */
    Optional<Route> findByNameIgnoreCase(String name);

    /**
     * Cari rute berdasarkan nama (§4.7) — sumber kotak cari di daftar Rute.
     *
     * <p>{@code :search} sudah berupa pattern lowercase siap pakai; {@code null} berarti
     * "tanpa filter". Parameter null di dalam {@code lower()} membuat PostgreSQL gagal
     * infer tipe ({@code function lower(bytea) does not exist}) — karena itu yang
     * di-lower adalah KOLOMNYA, dan null disaring lebih dulu oleh {@code is null}.</p>
     */
    @Query("""
            select r from Route r
            where (:search is null or lower(r.name) like :search)
            """)
    Page<Route> search(@Param("search") String search, Pageable pageable);

    /**
     * Rute yang MEMUAT sebuah outlet (§4.7) — sumber kartu "Masuk rute" di halaman
     * detail outlet.
     *
     * <p>Disaring di server, bukan dengan menarik seluruh rute lalu memfilter di klien:
     * "urutan ke-3 dari 9" adalah angka agregat, dan daftar rute di klien hanya memuat
     * satu halaman sehingga rute yang memuat outlet ini bisa saja tidak ikut termuat.</p>
     */
    @Query(value = """
            select r from Route r
            where exists (select 1 from RouteOutlet ro
                          where ro.route = r and ro.outlet.id = :outletId)
            """,
            countQuery = """
            select count(r) from Route r
            where exists (select 1 from RouteOutlet ro
                          where ro.route = r and ro.outlet.id = :outletId)
            """)
    Page<Route> findByOutletId(@Param("outletId") UUID outletId, Pageable pageable);
}
