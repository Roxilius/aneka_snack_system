package com.anekasnack.stock.model;

import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Response GET /stock/movements (API_CONTRACT §5.2).
 *
 * @param createdTz zona (id IANA) tempat mutasi dicatat; {@code createdAt} di atasnya
 *                  UTC. Klien menampilkan {@code createdAt} MEMAKAI zona ini, bukan
 *                  memaksanya ke WIB.
 */
public record StockMovementResponse(
        UUID id,
        UUID productId,
        UUID fromLocationId,
        UUID toLocationId,
        int qty,
        StockCondition condition,
        StockMovementType movementType,
        StockMovementRef refType,
        UUID refId,
        String docNo,
        String notes,
        LocalDateTime createdAt,
        String createdTz
) {
}
