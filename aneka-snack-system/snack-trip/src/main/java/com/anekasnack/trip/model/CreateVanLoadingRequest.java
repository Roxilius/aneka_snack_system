package com.anekasnack.trip.model;

import com.anekasnack.stock.client.StockCondition;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Request POST /trips/{id}/van-loadings (API_CONTRACT §6.1).
 * Side effect: movement OUT gudang → IN van; trip → IN_PROGRESS.
 */
public record CreateVanLoadingRequest(
        LocalDateTime loadedAt,
        @NotEmpty @Valid List<Item> items,
        String notes
) {

    public record Item(
            @NotNull UUID productId,
            @NotNull @Positive Integer qty,
            @NotNull StockCondition condition
    ) {
    }
}
