package com.anekasnack.trip.model;

import com.anekasnack.stock.client.StockCondition;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Request POST /cargo/shipments/{id}/pickup (API_CONTRACT §6.2).
 * receivedItems masuk van; titipItems dititip di loket (CARGO_TITIP)
 * bila van penuh. Status shipment: PICKED_UP bila semua diterima,
 * tetap ARRIVED bila ada titip balance.
 */
public record CargoPickupRequest(
        LocalDateTime pickedAt,
        String notes,
        @Valid List<ReceivedItem> receivedItems,
        @Valid List<TitipItem> titipItems
) {

    public record ReceivedItem(
            @NotNull UUID productId,
            @NotNull @Positive Integer qty,
            @NotNull StockCondition condition
    ) {
    }

    public record TitipItem(
            @NotNull UUID productId,
            @NotNull @Positive Integer qty,
            @NotNull StockCondition condition,
            @NotNull UUID titipLocationId,
            String notes
    ) {
    }
}
