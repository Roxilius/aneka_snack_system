package com.anekasnack.stock.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Request POST /production-batches (API_CONTRACT §5.1) — idempotent.
 * Side effect: movement IN ke warehouse dengan condition GOOD.
 *
 * @param createdTz zona (id IANA) tempat dokumen dibuat, mis. {@code Asia/Makassar}.
 *                  Diisi klien dari perangkatnya, bukan diketik pengguna:
 *                  {@code Intl.DateTimeFormat().resolvedOptions().timeZone} di web,
 *                  padanannya di mobile. Waktunya sendiri tetap disimpan UTC.
 */
public record CreateProductionBatchRequest(
        @NotNull UUID productId,
        @NotNull @Positive Integer qty,
        @NotBlank String batchCode,
        @NotNull LocalDate productionDate,
        LocalDate expiryDate,
        @NotNull UUID warehouseLocationId,
        String notes,
        @NotBlank @ValidTimeZone String createdTz
) {
}
