package com.anekasnack.trip.model;

import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.trip.entity.CargoShipmentStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response POST /cargo/shipments/{id}/pickup (API_CONTRACT §6.2).
 *
 * <p>Tanpa {@code titipBalances} — penitipan sisa adalah dokumen tersendiri
 * ({@code POST /stock/titips}, §6.4), bukan bagian dari pengambilan ini.</p>
 *
 * @param createdTz zona (id IANA) tempat pengambilan dicatat; {@code pickedAt} di
 *                  atasnya UTC.
 */
public record CargoPickupResponse(
        UUID id,
        UUID shipmentId,
        CargoShipmentStatus shipmentStatus,
        UUID vanLocationId,
        LocalDateTime pickedAt,
        String notes,
        List<Item> receivedItems,
        String createdTz
) {

    public record Item(UUID productId, int qty, StockCondition condition) {
    }
}
