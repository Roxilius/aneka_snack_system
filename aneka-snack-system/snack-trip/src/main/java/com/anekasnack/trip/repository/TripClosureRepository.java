package com.anekasnack.trip.repository;

import com.anekasnack.trip.client.TripClosureExportTotals;
import com.anekasnack.trip.entity.TripClosure;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Rekap penutupan trip — SISI BACA saja untuk saat ini (sisi TULIS modul trip belum
 * digarap, TECH_DEBT T-2).
 */
public interface TripClosureRepository extends JpaRepository<TripClosure, UUID> {

    /**
     * Total kas yang sudah disetor sales ke owner, sepanjang waktu — setengah dari KPI
     * "kas belum disetor" (API_CONTRACT §14.1).
     *
     * <p>Yang dijumlahkan {@code cash_deposited} (yang benar-benar diserahkan), BUKAN
     * {@code total_cash_collected} (yang seharusnya diserahkan). Keduanya bisa berbeda
     * — dan justru selisih itulah yang harus tetap terbaca sebagai kas di tangan, bukan
     * hilang karena tripnya sudah ditutup.</p>
     *
     * <p>Sekarang selalu 0: seed tidak membuat satu pun penutupan trip.</p>
     */
    @Query("select coalesce(sum(c.cashDeposited), 0L) from TripClosure c")
    long sumCashDeposited();

    /**
     * Penutupan trip pada {@code [from, to)} untuk ekspor Laporan Trip Closure (UC-O-26 §19).
     *
     * <p><b>Rentangnya diukur terhadap {@code closedAt}</b>, bukan terhadap tanggal jalannya
     * trip: yang direkonsiliasi akuntan adalah setoran, dan setoran terjadi saat penutupan.
     * Trip yang mulai akhir Juli lalu ditutup awal Agustus karena itu masuk laporan Agustus.</p>
     *
     * <p>{@code join fetch c.trip} disengaja: baris laporan memajang sales, rute, dan tanggal
     * rencana yang seluruhnya milik {@code Trip}. Tanpa fetch, membacanya di dalam perulangan
     * perakit berkas menerbitkan satu query per baris — N+1 yang pada ekspor terjadi ratusan
     * kali, bukan sekali di satu layar.</p>
     *
     * <p>Urutannya MENAIK. Berkas laporan dibaca dari awal periode ke akhir, kebalikan dari
     * daftar layar yang menaruh terbaru di atas.</p>
     */
    @Query("""
            select c from TripClosure c
            join fetch c.trip t
            where c.closedAt >= :from
              and c.closedAt < :to
              and (:salesUserId is null or t.salesUserId = :salesUserId)
            order by c.closedAt asc
            """)
    List<TripClosure> searchForExport(@Param("from") LocalDateTime from,
                                      @Param("to") LocalDateTime to,
                                      @Param("salesUserId") UUID salesUserId,
                                      Pageable pageable);

    /**
     * Rekap {@link #searchForExport} atas SELURUH hasil saringan — bukan atas baris yang
     * terambil.
     *
     * <p>Penyaringnya WAJIB tetap identik dengan {@link #searchForExport}. Rekap yang
     * penyaringnya menyimpang dari daftarnya adalah cacat yang paling sulit terlihat: kedua
     * angka masuk akal sendiri-sendiri, dan hanya selisihnya yang salah.</p>
     *
     * <p>SELALU satu baris — agregat tanpa {@code group by} menghasilkan satu baris, dan
     * nolnya datang dari {@code coalesce}. Perakit berkas tidak perlu menangani "tidak ada
     * baris" sebagai kasus terpisah (skenario E1).</p>
     */
    @Query("""
            select new com.anekasnack.trip.client.TripClosureExportTotals(
                       count(c),
                       coalesce(sum(c.totalSales), 0L),
                       coalesce(sum(c.totalCashCollected), 0L),
                       coalesce(sum(c.totalTransferCollected), 0L),
                       coalesce(sum(c.totalOutstandingReceivable), 0L),
                       coalesce(sum(c.totalExpense), 0L),
                       coalesce(sum(c.cashDeposited), 0L))
            from TripClosure c
            join c.trip t
            where c.closedAt >= :from
              and c.closedAt < :to
              and (:salesUserId is null or t.salesUserId = :salesUserId)
            """)
    TripClosureExportTotals sumForExport(@Param("from") LocalDateTime from,
                                         @Param("to") LocalDateTime to,
                                         @Param("salesUserId") UUID salesUserId);
}
