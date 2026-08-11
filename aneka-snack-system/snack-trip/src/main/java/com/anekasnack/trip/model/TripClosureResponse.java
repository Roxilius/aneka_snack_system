package com.anekasnack.trip.model;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Response POST /trips/{id}/close — rekap final trip (API_CONTRACT §6.1).
 *
 * @param createdTz zona (id IANA) tempat trip ditutup; {@code closedAt} di atasnya UTC.
 *                  Klien menampilkan {@code closedAt} MEMAKAI zona ini.
 */
public record TripClosureResponse(
        UUID id,
        String docNo,
        UUID tripId,
        long totalSales,
        long totalCashCollected,
        long totalTransferCollected,
        long totalOutstandingReceivable,
        long totalExpense,
        long cashDeposited,
        LocalDateTime closedAt,
        String createdTz
) {
}
