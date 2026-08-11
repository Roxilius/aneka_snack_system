package com.anekasnack.trip.model;

import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.trip.entity.CargoShipmentStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response cargo shipment (API_CONTRACT §6.2).
 *
 * @param createdTz zona (id IANA) tempat pengiriman dicatat; {@code shippedAt} di
 *                  atasnya UTC. Klien menampilkan {@code shippedAt} MEMAKAI zona ini.
 */
public record CargoShipmentResponse(
        UUID id,
        String docNo,
        UUID tripId,
        String expedition,
        String trackingNo,
        String destinationCity,
        String destinationLoket,
        LocalDateTime shippedAt,
        LocalDateTime estimatedArrivalAt,
        CargoShipmentStatus status,
        List<Item> items,
        String createdTz
) {

    public record Item(UUID productId, int qty, StockCondition condition) {
    }
}
