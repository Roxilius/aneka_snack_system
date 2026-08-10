package com.anekasnack.stock.model;

import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.entity.StockMovementRef;
import com.anekasnack.stock.entity.StockMovementType;

import java.time.LocalDateTime;
import java.util.UUID;

/** Response GET /stock/movements (API_CONTRACT §5.2). */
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
        LocalDateTime createdAt
) {
}
