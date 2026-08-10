package com.anekasnack.sales.model;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import java.util.List;
import java.util.UUID;

/**
 * Request POST /walk-in-sales — 1 klik: quotation SUCCESS + invoice + receipt
 * dalam satu transaksi (API_CONTRACT §10.1). Wajib full payment:
 * cash+transfer = total; transfer > 0 wajib ref + evidence.
 */
public record WalkInSaleRequest(
        @NotNull UUID tripId,
        UUID activityId,
        String customerName,
        String customerPhone,
        @NotEmpty @Valid List<Item> items,
        @NotNull @PositiveOrZero Long cashAmount,
        @NotNull @PositiveOrZero Long transferAmount,
        String transferRef,
        List<String> evidenceUrls
) {

    public record Item(
            @NotNull UUID productId,
            @NotNull @Positive Integer qty,
            @NotNull @PositiveOrZero Long unitPrice
    ) {
    }
}
