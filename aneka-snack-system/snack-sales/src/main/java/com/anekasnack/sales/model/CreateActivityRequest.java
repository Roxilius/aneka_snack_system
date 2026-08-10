package com.anekasnack.sales.model;

import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Request POST /activities — check-in kunjungan outlet, idempotent
 * (API_CONTRACT §7.1). Lat/lng boleh null bila GPS gagal lock 10 detik (R-06).
 */
public record CreateActivityRequest(
        @NotNull UUID tripId,
        @NotNull UUID outletId,
        BigDecimal checkInLat,
        BigDecimal checkInLng,
        LocalDateTime checkInAt
) {
}
