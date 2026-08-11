package com.anekasnack.trip.model;

import com.anekasnack.trip.entity.TripStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Response trip untuk list & create (API_CONTRACT §6.1).
 *
 * @param createdTz zona (id IANA) tempat trip dibuat; kolom waktu di atasnya UTC.
 *                  Klien menampilkannya MEMAKAI zona ini, bukan memaksanya ke WIB.
 */
public record TripResponse(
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
        String createdTz
) {
}
