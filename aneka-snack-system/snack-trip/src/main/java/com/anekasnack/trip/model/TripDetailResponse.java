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
        UUID salesUserId,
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

    /** Agregat berjalan; angka final tersimpan di trip_closures saat close. */
    public record Summary(
            long totalSales,
            long totalCashCollected,
            long totalTransferCollected,
            long totalOutstandingReceivable,
            long totalExpense
    ) {
    }
}
