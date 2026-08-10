package com.anekasnack.trip.model;

import com.anekasnack.stock.client.StockCondition;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Request POST /cargo/shipments (API_CONTRACT §6.2).
 * Side effect: movement OUT gudang → IN CARGO_IN_TRANSIT.
 */
public record CreateCargoShipmentRequest(
        @NotNull UUID tripId,
        @NotBlank String expedition,
        String trackingNo,
        @NotBlank String destinationCity,
        String destinationLoket,
        LocalDateTime estimatedArrivalAt,
        @NotEmpty @Valid List<Item> items
) {

    public record Item(
            @NotNull UUID productId,
            @NotNull @Positive Integer qty,
            @NotNull StockCondition condition
    ) {
    }
}
