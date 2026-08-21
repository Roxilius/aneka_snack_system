package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.ExpenseCategory;
import com.anekasnack.trip.entity.TripExpense;
import com.anekasnack.trip.repository.projection.ExpenseCategoryTotal;
import com.anekasnack.trip.repository.projection.SalesAmount;
import com.anekasnack.trip.repository.projection.TripAmount;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Biaya trip (API_CONTRACT §12). */
public interface TripExpenseRepository extends JpaRepository<TripExpense, UUID> {

    /**
     * Daftar berfilter; selaras {@code idx_trip_expenses_trip} (V009).
     *
     * <p>Batas tanggal berupa {@code LocalDateTime} berisi UTC, dan itu hanya benar
     * selama JVM berjalan di UTC — dijamin {@code UtcTimeZoneVerifier}. Alasan yang sama
     * sudah didokumentasikan di {@code InvoiceRepository.sumBetween}.</p>
     *
     * <p><b>Batas waktunya di-{@code cast} eksplisit.</b> Ditulis polos sebagai
     * {@code :from is null or …}, PostgreSQL menolak SELURUH query dengan
     * {@code could not determine data type of parameter} begitu batasnya null: parameter
     * yang hanya muncul di sisi kiri {@code is null} tidak punya konteks tipe apa pun.
     * UUID dan enum di atasnya lolos karena driver mengirimkan tipenya sendiri; timestamp
     * tidak. Keluarga masalah yang sama dengan gotcha {@code lower(bytea)} di
     * {@code RouteRepository.search} — dan sama-sama hanya muncul di database nyata,
     * tidak pernah di unit test yang me-mock repository-nya.</p>
     */
    @Query("""
            select e from TripExpense e
            where (:tripId is null or e.trip.id = :tripId)
              and (:category is null or e.category = :category)
              and (cast(:from as LocalDateTime) is null or e.spentAt >= :from)
              and (cast(:to as LocalDateTime) is null or e.spentAt < :to)
            order by e.spentAt desc
            """)
    Page<TripExpense> search(@Param("tripId") UUID tripId,
                             @Param("category") ExpenseCategory category,
                             @Param("from") LocalDateTime from,
                             @Param("to") LocalDateTime to,
                             Pageable pageable);

    /**
     * Rekap per kategori atas filter yang SAMA dengan {@link #search} — dihitung di
     * database, satu query untuk seluruh hasil (bukan satu halaman).
     *
     * <p>Kategori tanpa biaya tidak muncul sebagai baris; pemanggil yang memutuskan
     * apakah menampilkannya sebagai nol. Menampilkan tujuh kategori yang enam di
     * antaranya Rp 0 justru menyembunyikan yang satu-satunya berisi.</p>
     */
    @Query("""
            select new com.anekasnack.trip.repository.projection.ExpenseCategoryTotal(
                       e.category, coalesce(sum(e.amount), 0L))
            from TripExpense e
            where (:tripId is null or e.trip.id = :tripId)
              and (:category is null or e.category = :category)
              and (cast(:from as LocalDateTime) is null or e.spentAt >= :from)
              and (cast(:to as LocalDateTime) is null or e.spentAt < :to)
            group by e.category
            """)
    List<ExpenseCategoryTotal> sumByCategory(@Param("tripId") UUID tripId,
                                             @Param("category") ExpenseCategory category,
                                             @Param("from") LocalDateTime from,
                                             @Param("to") LocalDateTime to);

    /**
     * Total biaya SATU trip — komponen {@code TripDetailResponse.Summary.totalExpense}
     * dan pengurang dalam rumus setoran (§6.1).
     *
     * <p>Satu-satunya angka di ringkasan trip yang HIDUP hari ini; empat lainnya berasal
     * dari modul penjualan yang sisi tulisnya belum ada.</p>
     */
    @Query("select coalesce(sum(e.amount), 0L) from TripExpense e where e.trip.id = :tripId")
    long sumByTrip(@Param("tripId") UUID tripId);

    /**
     * Total biaya untuk SEKELOMPOK trip sekaligus — dipakai bila daftar trip kelak
     * menampilkan kolom biaya; batch sejak awal agar tidak ada versi per-baris yang
     * menggoda dipakai di perulangan.
     */
    @Query("""
            select new com.anekasnack.trip.repository.projection.TripAmount(
                       e.trip.id, coalesce(sum(e.amount), 0L))
            from TripExpense e
            where e.trip.id in :tripIds
            group by e.trip.id
            """)
    List<TripAmount> sumByTrips(@Param("tripIds") Collection<UUID> tripIds);

    /**
     * Total biaya per SALES pada {@code [from, to)} — kolom {@code expenseTotal} layar
     * performance (UC-O-23 §2.1).
     *
     * <p>Pengelompokannya lewat {@code e.trip.salesUserId}: atribusi "per sales" di
     * seluruh laporan ini seragam mengikuti pemilik TRIP, bukan
     * {@code created_by_user_id} biaya itu (keputusan K2). Biaya yang diketik kernet atau
     * owner atas nama sales tetap biaya perjalanannya.</p>
     *
     * <p>Yang disaring {@code spent_at}, BUKAN irisan trip-nya: trip ±14 hari kerap
     * melintasi batas bulan, dan solar yang dibeli tanggal 2 bukan biaya bulan lalu hanya
     * karena tripnya berangkat tanggal 28.</p>
     *
     * <p>Batasnya TIDAK ber-{@code cast} seperti {@link #search}: di sana parameternya
     * boleh null sehingga hanya muncul di sisi kiri {@code is null} dan PostgreSQL
     * kehilangan konteks tipe; di sini keduanya wajib terisi dan langsung dibandingkan
     * dengan kolom, jadi tipenya jelas.</p>
     *
     * <p>Sales tanpa biaya cukup absen dari hasil; pemanggil yang menerjemahkan absen
     * menjadi nol.</p>
     */
    @Query("""
            select new com.anekasnack.trip.repository.projection.SalesAmount(
                       e.trip.salesUserId, coalesce(sum(e.amount), 0L))
            from TripExpense e
            where e.spentAt >= :from and e.spentAt < :to
            group by e.trip.salesUserId
            """)
    List<SalesAmount> sumBySalesBetween(@Param("from") LocalDateTime from,
                                        @Param("to") LocalDateTime to);

    /**
     * Varian {@link #sumByTrips} yang DIBATASI periode — {@code marginTrip} per baris
     * trip pada drill-down.
     *
     * <p>Method tersendiri, bukan menambahkan batas opsional ke {@link #sumByTrips}:
     * yang lama menjawab "berapa total biaya trip ini seumur hidupnya" (ringkasan trip
     * §6.1) dan itu memang harus tanpa batas. Melonggarkannya jadi satu method
     * berparameter-null membuat pemanggil berikutnya mengira sudah memilih periode
     * padahal belum — persis jebakan yang sudah dicatat di {@code countByStatus}.</p>
     */
    @Query("""
            select new com.anekasnack.trip.repository.projection.TripAmount(
                       e.trip.id, coalesce(sum(e.amount), 0L))
            from TripExpense e
            where e.trip.id in :tripIds
              and e.spentAt >= :from and e.spentAt < :to
            group by e.trip.id
            """)
    List<TripAmount> sumByTripsBetween(@Param("tripIds") Collection<UUID> tripIds,
                                       @Param("from") LocalDateTime from,
                                       @Param("to") LocalDateTime to);

    /**
     * Dokumen biaya SATU sales pada {@code [from, to)}, terbaru dulu — daftar biaya pada
     * drill-down performance.
     *
     * <p>{@code Pageable} dipakai semata sebagai {@code LIMIT}: pemotongan dilakukan
     * database, bukan dengan menarik seluruh biaya lalu memotong list di service (pola
     * {@code InvoiceRepository.findRecent}).</p>
     *
     * <p>Urutannya ditambah {@code id} sebagai tie-break — dua biaya yang dicatat pada
     * detik yang sama (satu tarikan sinkron dari outbox offline melakukan persis itu)
     * akan berganti-ganti urutan antar permintaan, dan yang ke-21 bisa muncul-hilang dari
     * potongan "20 terbaru" tanpa ada yang berubah.</p>
     */
    @Query("""
            select e from TripExpense e
            where e.trip.salesUserId = :salesUserId
              and e.spentAt >= :from and e.spentAt < :to
            order by e.spentAt desc, e.id desc
            """)
    List<TripExpense> findRecentBySales(@Param("salesUserId") UUID salesUserId,
                                        @Param("from") LocalDateTime from,
                                        @Param("to") LocalDateTime to,
                                        Pageable pageable);
}
