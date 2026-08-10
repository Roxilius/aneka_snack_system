package com.anekasnack.trip.model;

import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.trip.entity.CargoShipmentStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** Response POST /cargo/shipments/{id}/pickup: detail pickup + titip (API_CONTRACT §6.2). */
public record CargoPickupResponse(
        UUID id,
        UUID shipmentId,
        CargoShipmentStatus shipmentStatus,
        LocalDateTime pickedAt,
        String notes,
        List<Item> receivedItems,
        List<TitipBalanceItem> titipBalances
) {

    public record Item(UUID productId, int qty, StockCondition condition) {
    }

    public record TitipBalanceItem(
            UUID id, UUID productId, int qty, UUID titipLocationId, String notes) {
    }
}
