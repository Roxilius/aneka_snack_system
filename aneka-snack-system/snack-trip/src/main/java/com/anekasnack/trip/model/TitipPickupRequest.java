package com.anekasnack.trip.model;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Request POST /cargo/titip-pickups — sales kembali mengambil barang titipan
 * (API_CONTRACT §6.2). Side effect: movement OUT CARGO_TITIP → IN van.
 */
public record TitipPickupRequest(
        @NotNull UUID titipBalanceId,
        LocalDateTime pickedAt,
        @NotNull @Positive Integer qty
) {
}
