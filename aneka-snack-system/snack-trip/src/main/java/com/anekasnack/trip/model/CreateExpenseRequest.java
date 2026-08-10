package com.anekasnack.trip.model;

import com.anekasnack.trip.entity.ExpenseCategory;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Request POST /expenses — idempotent, boleh kapan saja selama trip
 * IN_PROGRESS (API_CONTRACT §12.1). Foto struk via multipart terpisah.
 */
public record CreateExpenseRequest(
        @NotNull UUID tripId,
        @NotNull ExpenseCategory category,
        @NotNull @Positive Long amount,
        LocalDateTime spentAt,
        String notes
) {
}
