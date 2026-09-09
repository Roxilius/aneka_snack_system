package com.anekasnack.master.repository;

import com.anekasnack.master.entity.RouteOutlet;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RouteOutletRepository extends JpaRepository<RouteOutlet, UUID> {

    /**
     * Susunan outlet SATU route — join fetch outlet agar outletName terisi
     * tanpa N+1; urut sesuai index (route_id, sequence_order).
     */
    @Query("""
            select ro from RouteOutlet ro join fetch ro.outlet
            where ro.route.id = :routeId
            order by ro.sequenceOrder
            """)
    List<RouteOutlet> findByRouteIdOrderBySequenceOrder(@Param("routeId") UUID routeId);

    /** Susunan outlet SEHALAMAN route sekaligus (anti N+1 di list). */
    @Query("""
            select ro from RouteOutlet ro join fetch ro.outlet
            where ro.route.id in :routeIds
            order by ro.route.id, ro.sequenceOrder
            """)
    List<RouteOutlet> findByRouteIdInOrderBySequenceOrder(@Param("routeIds") Collection<UUID> routeIds);

    /**
     * Jumlah outlet per rute untuk SEKELOMPOK rute sekaligus — dipakai
     * {@code RouteClient.getRoutes} melabeli daftar trip.
     *
     * <p>Rute tanpa outlet cukup ABSEN dari hasil ({@code group by} tidak menghasilkan
     * baris untuk himpunan kosong); pemanggil yang memutuskan bahwa absen berarti nol.
     * Pola yang sama dipakai {@code TripClient.countActiveByRouteIds}.</p>
     */
    @Query("""
            select new com.anekasnack.master.repository.IdCount(ro.route.id, count(ro))
            from RouteOutlet ro
            where ro.route.id in :routeIds
            group by ro.route.id
            """)
    List<IdCount> countOutletsByRouteIds(@Param("routeIds") Collection<UUID> routeIds);

    /** Jumlah outlet SATU rute — guard {@code POST /trips} E2 (rute tanpa outlet ditolak). */
    long countByRouteId(UUID routeId);

    /**
     * Rute mana saja yang memuat sebuah outlet — guard hapus outlet
     * ({@code OutletServiceImpl.delete}), yang lalu menanyakan trip aktifnya ke
     * {@code TripClient.countActiveByRouteIds}.
     *
     * <p>Arahnya outlet→rute karena arah sebaliknya buntu: modul trip tidak menyimpan
     * satu pun {@code outlet_id}, jadi {@code master.route_outlets} — yang dimiliki modul
     * INI — adalah satu-satunya tempat hubungan itu ada. FK lintas modul sengaja dilepas
     * (PDD §2.4.2), dan menjoinnya dari sisi trip akan melanggar batas yang dijaga
     * {@code SchemaBoundaryIT}.</p>
     *
     * <p><b>Saringan {@code deletedAt is null} WAJIB ditulis eksplisit.</b>
     * {@code @SQLRestriction} hanya terpasang di {@link com.anekasnack.master.entity.Route},
     * bukan di {@code RouteOutlet}, jadi menyeberang lewat {@code ro.route} tetap
     * mengembalikan rute yang sudah dihapus. Tanpa saringan ini sebuah outlet bisa
     * tertahan oleh rute yang tidak tampil di layar mana pun — penolakan yang mustahil
     * diselesaikan pengguna, karena rute penyebabnya tak bisa dibuka apalagi ditutup.
     * Sengaja TIDAK bersandar pada kenyataan bahwa {@code RouteServiceImpl.delete}
     * kebetulan sudah menolak menghapus rute bertrip aktif: itu invariant milik jalur
     * lain yang bisa berubah tanpa menyentuh query ini.</p>
     *
     * <p>Dipakai HANYA di jalur hapus — satu outlet, satu permintaan. Jangan dipanggil
     * dari perulangan baris daftar.</p>
     */
    @Query("""
            select ro.route.id from RouteOutlet ro
            where ro.outlet.id = :outletId and ro.route.deletedAt is null
            """)
    List<UUID> findRouteIdsByOutletId(@Param("outletId") UUID outletId);

    /**
     * Urutan perhentian TERAKHIR sebuah rute — dipakai saat outlet yang baru didaftarkan
     * sales disisipkan ke rute trip yang sedang berjalan (UC-S-05).
     *
     * <p>{@code Optional} kosong berarti rutenya belum punya perhentian sama sekali; yang
     * memutuskan bahwa itu berarti mulai dari 1 adalah pemanggilnya. {@code max()} atas
     * himpunan kosong mengembalikan {@code null}, bukan nol — dan nol yang disimpulkan di
     * dalam query ini akan menyembunyikan perbedaan antara "rute kosong" dan "rute yang
     * perhentian pertamanya bernomor 0".</p>
     */
    @Query("select max(ro.sequenceOrder) from RouteOutlet ro where ro.route.id = :routeId")
    Optional<Integer> maxSequenceOrderByRouteId(@Param("routeId") UUID routeId);

    /**
     * Outlet mana saja dari sekelompok id yang masih jadi anggota sebuah rute — bahan guard
     * "outlet yang sedang dikunjungi tak boleh dikeluarkan dari rute"
     * ({@code RouteServiceImpl.replaceAssignments}).
     */
    @Query("""
            select ro.outlet.id from RouteOutlet ro
            where ro.route.id = :routeId and ro.outlet.id in :outletIds
            """)
    List<UUID> findOutletIdsByRouteIdAndOutletIdIn(@Param("routeId") UUID routeId,
                                                   @Param("outletIds") Collection<UUID> outletIds);

    /** Bulk delete satu statement — dipakai pola replace saat assign ulang. */
    @Modifying
    @Query("delete from RouteOutlet ro where ro.route.id = :routeId")
    void deleteByRouteId(@Param("routeId") UUID routeId);
}
