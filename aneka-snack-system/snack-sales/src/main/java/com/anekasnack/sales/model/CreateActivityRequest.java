package com.anekasnack.sales.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Request POST /activities — check-in kunjungan outlet, idempotent
 * (API_CONTRACT §7.1). Lat/lng boleh null bila GPS gagal lock 10 detik (R-06).
 *
 * @param createdTz zona (id IANA) tempat check-in terjadi, mis.
 *                  {@code Asia/Makassar}. Diisi klien dari perangkatnya, bukan diketik
 *                  pengguna, dan TIDAK bisa diturunkan dari outlet: walk-in tak punya
 *                  outlet sama sekali. Menerangkan {@code checkInAt}, yang tetap UTC.
 */
public record CreateActivityRequest(
        @NotNull UUID tripId,
        @NotNull UUID outletId,
        BigDecimal checkInLat,
        BigDecimal checkInLng,
        LocalDateTime checkInAt,
        @NotBlank @ValidTimeZone String createdTz
) {
}
