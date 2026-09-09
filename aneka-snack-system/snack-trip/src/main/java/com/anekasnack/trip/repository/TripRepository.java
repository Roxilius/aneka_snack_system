package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.repository.projection.SalesTripCount;
import com.anekasnack.trip.repository.projection.TripSalesUser;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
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
     * Id trip pada sebuah rute berstatus tertentu — bahan
     * {@code TripClient.activeTripIdsByRouteId}, guard menyusun ulang rute.
     *
     * <p>Statusnya PARAMETER dengan alasan yang sama seperti {@link #countByRouteIds} di
     * atas: himpunan "aktif" ditetapkan SEKALI di {@code TripQueryServiceImpl.ACTIVE} dan
     * dipakai bersama seluruh guard, supaya tak ada dua definisi yang bisa menyimpang.</p>
     */
    @Query("select t.id from Trip t where t.routeId = :routeId and t.status in :statuses")
    List<UUID> findIdsByRouteIdAndStatusIn(@Param("routeId") UUID routeId,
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

    /**
     * Guard §6.1 E1 — <b>satu sales, satu trip berjalan</b>.
     *
     * <p>Yang menahan hanya {@code IN_PROGRESS}, bukan seluruh trip aktif: van dimuat dari
     * nol setiap trip, dan dua van berjalan milik satu orang membuat isi van mustahil
     * ditelusuri (UC-O-16 E1). Trip {@code PLANNED} belum punya muatan, jadi menjadwalkan
     * perjalanan berikutnya selagi yang sekarang berjalan tetap boleh — justru itulah cara
     * rute disusun di muka.</p>
     */
    boolean existsBySalesUserIdAndStatus(UUID salesUserId, TripStatus status);

    /**
     * Trip sales yang sedang BERJALAN — separuh pertama {@code GET /trips/current} (§6.1).
     *
     * <p>{@code findFirst}, bukan {@code findBy}, meski hasilnya dijamin tunggal oleh guard
     * E1 di atas: data lama yang lahir sebelum guard itu ada tetap mungkin menyimpan dua
     * baris, dan {@code findBy} akan menjawabnya dengan
     * {@code IncorrectResultSizeDataAccessException} — yaitu 500 pada layar pertama yang
     * dibuka sales tiap pagi. Membalas salah satunya jauh lebih baik daripada tidak
     * membalas apa pun.</p>
     */
    Optional<Trip> findFirstBySalesUserIdAndStatus(UUID salesUserId, TripStatus status);

    /**
     * Trip sales yang paling dekat DIJADWALKAN — separuh kedua {@code GET /trips/current}:
     * dipakai saat belum ada trip berjalan, supaya layar sales pagi hari menyebut
     * "menunggu muat van" alih-alih tampil kosong.
     *
     * <p>Berbeda dari {@code IN_PROGRESS}, {@code PLANNED} memang boleh lebih dari satu —
     * menjadwalkan perjalanan berikutnya selagi yang sekarang berjalan justru cara rute
     * disusun di muka (lihat {@link #existsBySalesUserIdAndStatus}). Karena itu urutannya
     * harus DETERMINISTIK: {@code plannedStartDate} saja tidak cukup, sebab dua trip yang
     * dijadwalkan pada tanggal sama akan berganti-ganti jawaban antar permintaan dan
     * membuat layar seolah berpindah trip sendiri. {@code id} menjadi tie-break-nya.</p>
     */
    Optional<Trip> findFirstBySalesUserIdAndStatusOrderByPlannedStartDateAscIdAsc(
            UUID salesUserId, TripStatus status);

    /**
     * Daftar trip berfilter (API_CONTRACT §6.1) — {@code salesUserId} &amp; {@code status}
     * keduanya opsional. Selaras {@code idx_trips_sales_status} (V009).
     */
    @Query("""
            select t from Trip t
            where (:salesUserId is null or t.salesUserId = :salesUserId)
              and (:status is null or t.status = :status)
            """)
    Page<Trip> search(@Param("salesUserId") UUID salesUserId,
                      @Param("status") TripStatus status,
                      Pageable pageable);

    /**
     * Kunci baris trip sebelum mengubah statusnya — dipakai muat van (→ {@code IN_PROGRESS})
     * dan tutup trip (→ {@code CLOSED}).
     *
     * <p>Tanpa kunci, dua permintaan tutup yang tiba bersamaan sama-sama membaca status
     * {@code IN_PROGRESS} lalu sama-sama menerbitkan {@code trip_closures} — dan yang
     * kedua baru gagal di constraint {@code UNIQUE(trip_id)}, sebagai 500, setelah stok
     * dan nomor dokumen terlanjur bergerak. Kunci idempotency menutup pengiriman ULANG
     * yang identik, bukan dua permintaan berbeda yang kebetulan bersamaan.</p>
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Trip t where t.id = :id")
    Optional<Trip> findForUpdate(@Param("id") UUID id);

    /**
     * Pasangan {@code tripId → salesUserId} untuk SELURUH trip — menopang
     * {@code TripPerformanceClient.salesUserIdByAllTrips}.
     *
     * <p>Tanpa filter apa pun, dengan sengaja: pemakainya adalah piutang, yang merupakan
     * SALDO, sehingga trip dari periode mana pun tetap harus bisa ditemukan pemiliknya
     * (lihat javadoc method client-nya).</p>
     *
     * <p>Constructor expression, bukan {@code findAll()}: yang dibutuhkan cuma dua kolom,
     * dan ini satu-satunya query modul trip yang tumbuh seiring umur sistem — menarik
     * entity penuh berarti membawa {@code notes} dan seluruh kolom waktu setiap trip yang
     * pernah ada, hanya untuk dibuang.</p>
     */
    @Query("""
            select new com.anekasnack.trip.repository.projection.TripSalesUser(
                       t.id, t.salesUserId)
            from Trip t
            """)
    List<TripSalesUser> findAllSalesUserIds();

    /**
     * Jumlah trip per sales yang BERIRISAN dengan sebuah periode — satu query
     * {@code group by}, bukan satu query per sales.
     *
     * <p><b>Definisi "beririsan"</b> (UC-O-23 §3.2, dipakai bersama
     * {@link #findBySalesOverlapping}):
     * {@code planned_start_date < plannedBefore} DAN
     * ({@code actual_end_at IS NULL} ATAU {@code actual_end_at >= from}).
     * {@code plannedBefore} sudah berupa tanggal WIB batas-atas-eksklusif yang dihitung
     * service — repository tidak ikut menebak zona.</p>
     *
     * <p>Bagian kedua sengaja meloloskan {@code actual_end_at IS NULL}: trip yang masih
     * berjalan belum punya tanggal selesai, dan membuangnya berarti sales yang sedang di
     * jalan justru hilang dari laporan kinerja bulan ini.</p>
     *
     * <p>Sales tanpa trip tidak muncul sebagai baris (sifat {@code group by}); pemanggil
     * yang menerjemahkan absen menjadi nol.</p>
     */
    @Query("""
            select new com.anekasnack.trip.repository.projection.SalesTripCount(
                       t.salesUserId, count(t))
            from Trip t
            where t.plannedStartDate < :plannedBefore
              and (t.actualEndAt is null or t.actualEndAt >= :from)
            group by t.salesUserId
            """)
    List<SalesTripCount> countBySalesOverlapping(@Param("plannedBefore") LocalDate plannedBefore,
                                                 @Param("from") LocalDateTime from);

    /**
     * Trip SATU sales yang beririsan dengan sebuah periode, terbaru dulu — daftar trip
     * pada layar drill-down performance. Definisi "beririsan" sama persis dengan
     * {@link #countBySalesOverlapping}, dan memang harus: kalau keduanya berbeda, jumlah
     * di kolom KPI tidak akan cocok dengan banyaknya baris tepat di bawahnya.
     *
     * <p>Urutannya DETERMINISTIK — {@code plannedStartDate} saja tidak cukup, sebab dua
     * trip yang dijadwalkan pada tanggal sama akan berganti-ganti urutan antar permintaan
     * dan membuat daftar seolah mengacak dirinya sendiri saat halaman di-refresh.
     * {@code id} menjadi tie-break-nya (alasan yang sama dengan
     * {@link #findFirstBySalesUserIdAndStatusOrderByPlannedStartDateAscIdAsc}).</p>
     */
    @Query("""
            select t from Trip t
            where t.salesUserId = :salesUserId
              and t.plannedStartDate < :plannedBefore
              and (t.actualEndAt is null or t.actualEndAt >= :from)
            order by t.plannedStartDate desc, t.id desc
            """)
    List<Trip> findBySalesOverlapping(@Param("salesUserId") UUID salesUserId,
                                      @Param("plannedBefore") LocalDate plannedBefore,
                                      @Param("from") LocalDateTime from);
}
