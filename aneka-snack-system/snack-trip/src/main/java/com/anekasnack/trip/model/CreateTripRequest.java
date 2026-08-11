package com.anekasnack.trip.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Request POST /trips (API_CONTRACT §6.1).
 *
 * @param createdTz zona (id IANA) tempat trip ini dibuat, mis. {@code Asia/Makassar}.
 *                  Diisi klien dari perangkatnya, bukan diketik pengguna dan bukan
 *                  diturunkan dari rute — pembuat trip belum tentu berada di wilayah
 *                  rutenya. Waktunya sendiri tetap disimpan UTC.
 */
public record CreateTripRequest(
        @NotNull UUID routeId,
        @NotNull UUID salesUserId,
        @NotNull UUID vanLocationId,
        @NotNull LocalDate plannedStartDate,
        LocalDate plannedEndDate,
        String notes,
        @NotBlank @ValidTimeZone String createdTz
) {
}
