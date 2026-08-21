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

    /**
     * Satu baris (produk, kondisi) hasil pengambilan.
     *
     * @param qty        pcs yang benar-benar diterima; boleh 0 — baris yang dikirim tapi
     *                   tidak diterima sama sekali tetap dibawa, kalau tidak selisih
     *                   terbesar justru jadi satu-satunya yang tak terlihat.
     * @param shippedQty pcs menurut surat jalan; 0 untuk produk yang tak pernah dikirim.
     * @param variance   {@code qty - shippedQty}, dihitung DATABASE (kolom GENERATED),
     *                   bukan di sini: dua sumber untuk satu angka pasti menyimpang.
     */
    public record Item(UUID productId, int qty, StockCondition condition,
                       int shippedQty, int variance) {
    }
}
