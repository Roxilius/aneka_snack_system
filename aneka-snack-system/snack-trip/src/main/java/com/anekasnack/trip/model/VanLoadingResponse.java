package com.anekasnack.trip.model;

import com.anekasnack.stock.client.StockCondition;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** Response van loading (API_CONTRACT §6.1). */
public record VanLoadingResponse(
        UUID id,
        UUID tripId,
        LocalDateTime loadedAt,
        String notes,
        List<Item> items
) {

    public record Item(UUID productId, int qty, StockCondition condition) {
    }
}
