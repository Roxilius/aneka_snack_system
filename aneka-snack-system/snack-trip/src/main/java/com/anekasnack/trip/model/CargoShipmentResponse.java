package com.anekasnack.trip.model;

import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.trip.entity.CargoShipmentStatus;
import com.anekasnack.trip.entity.PackageType;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response cargo shipment (API_CONTRACT §6.2).
 *
 * <p>Status hanya {@code IN_TRANSIT} → {@code PICKED_UP} (atau {@code CANCELED}).
 * <b>Tidak ada {@code ARRIVED}</b> (dibuang 19 Jul 2026): gudang tidak punya cara
 * mengetahui kapan barang tiba di loket, sehingga status itu akan selalu diisi tebakan.</p>
 *
 * @param topupRequestId permintaan top-up yang dipenuhi kiriman ini; null bila cargo
 *                       dikirim tanpa diminta.
 * @param createdTz      zona (id IANA) tempat pengiriman dicatat; {@code shippedAt} di
 *                       atasnya UTC. Klien menampilkan {@code shippedAt} MEMAKAI zona ini.
 */
public record CargoShipmentResponse(
        UUID id,
        String docNo,
        UUID tripId,
        UUID topupRequestId,
        String expedition,
        String trackingNo,
        String destinationCity,
        String destinationLoket,
        LocalDateTime shippedAt,
        LocalDateTime estimatedArrivalAt,
        BigDecimal totalWeightKg,
        CargoShipmentStatus status,
        String notes,
        List<Item> items,
        String createdTz
) {

    public record Item(
            UUID id,
            String packageLabel,
            PackageType packageType,
            UUID productId,
            int qty,
            StockCondition condition,
            BigDecimal weightKg
    ) {
    }
}
