package com.anekasnack.trip.model;

import com.anekasnack.trip.entity.TripStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Response GET /trips/{id}: detail + ringkasan berjalan (API_CONTRACT §6.1).
 *
 * @param createdTz zona (id IANA) tempat trip dibuat; kolom waktu di atasnya UTC.
 *                  Klien menampilkannya MEMAKAI zona ini, bukan memaksanya ke WIB.
 */
public record TripDetailResponse(
        UUID id,
        UUID routeId,
        String routeName,
        UUID salesUserId,
        String salesUserName,
        UUID vanLocationId,
        TripStatus status,
        LocalDate plannedStartDate,
        LocalDate plannedEndDate,
        LocalDateTime actualStartAt,
        LocalDateTime actualEndAt,
        String notes,
        Summary summary,
        String createdTz
) {

    /**
     * Agregat BERJALAN; angka finalnya tersimpan di {@code trip_closures} saat close.
     *
     * <p><b>Empat angka pertama akan 0 sampai sisi tulis modul penjualan mendarat</b>
     * (TECH_DEBT T-2) — {@code totalExpense} sudah hidup sejak sekarang. Layar WAJIB
     * menyebutkan sebabnya: Rp 0 tanpa keterangan terbaca sebagai kerusakan, dan owner
     * yang menyimpulkan "trip ini tidak menjual apa pun" akan salah.</p>
     *
     * @param expectedDeposit setoran yang SEHARUSNYA: {@code totalCashCollected −
     *                        totalExpense}. Dihitung backend, bukan di layar — dialog
     *                        tutup trip dan {@code trip_closures} harus menyebut angka
     *                        yang sama persis, dan dua tempat menghitung berarti dua
     *                        peluang berbeda. (Komponen refund dikeluarkan dari cakupan
     *                        MVP; retur diselesaikan lewat swap yang tidak menyentuh uang.)
     */
    public record Summary(
            long totalSales,
            long totalCashCollected,
            long totalTransferCollected,
            long totalOutstandingReceivable,
            long totalExpense,
            long expectedDeposit
    ) {
    }
}
