package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.TripClosure;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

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
}
