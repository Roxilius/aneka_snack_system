package com.anekasnack.trip.model;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.UUID;

/** Request POST /trips (API_CONTRACT §6.1). */
public record CreateTripRequest(
        @NotNull UUID routeId,
        @NotNull UUID salesUserId,
        @NotNull UUID vanLocationId,
        @NotNull LocalDate plannedStartDate,
        LocalDate plannedEndDate,
        String notes
) {
}
