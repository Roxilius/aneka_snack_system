package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.ExpenseCategory;
import com.anekasnack.trip.entity.TripExpense;
import com.anekasnack.trip.repository.projection.ExpenseCategoryTotal;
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
}
