package com.anekasnack.trip.model;

import com.anekasnack.stock.client.StockCondition;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.util.List;
import java.util.UUID;

/**
 * Request POST /trips/{id}/close — idempotent (API_CONTRACT §6.1).
 * opnameItems = hitung fisik sisa van; selisih men-generate adjustment
 * + dokumen opname (OP-...). Trip → CLOSED.
 */
public record CloseTripRequest(
        @NotNull @PositiveOrZero Long cashDeposited,
        String notes,
        @Valid List<OpnameItem> opnameItems
) {

    public record OpnameItem(
            @NotNull UUID productId,
            @NotNull StockCondition condition,
            @NotNull @PositiveOrZero Integer actualQty
    ) {
    }
}
