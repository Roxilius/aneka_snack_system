package com.anekasnack.sales.model;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import java.util.List;
import java.util.UUID;

/**
 * Request POST /quotations — idempotent (API_CONTRACT §8.1).
 * confirmWithInvoice: false = konsinyasi (PENDING, tanpa invoice);
 * true = direct sale (SUCCESS + invoice auto-create).
 */
public record CreateQuotationRequest(
        UUID activityId,
        @NotNull UUID outletId,
        @NotNull UUID tripId,
        @NotEmpty @Valid List<Item> items,
        boolean confirmWithInvoice,
        String notes
) {

    public record Item(
            @NotNull UUID productId,
            @NotNull @Positive Integer qty,
            @NotNull @PositiveOrZero Long unitPrice
    ) {
    }
}
