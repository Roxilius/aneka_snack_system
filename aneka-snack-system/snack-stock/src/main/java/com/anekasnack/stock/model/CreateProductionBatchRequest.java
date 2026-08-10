package com.anekasnack.stock.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Request POST /production-batches (API_CONTRACT §5.1) — idempotent.
 * Side effect: movement IN ke warehouse dengan condition GOOD.
 */
public record CreateProductionBatchRequest(
        @NotNull UUID productId,
        @NotNull @Positive Integer qty,
        @NotBlank String batchCode,
        @NotNull LocalDate productionDate,
        LocalDate expiryDate,
        @NotNull UUID warehouseLocationId,
        String notes
) {
}
