package com.anekasnack.stock.model;

import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.entity.StockMovementRef;
import com.anekasnack.stock.entity.StockMovementType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.util.UUID;

/** Request POST /stock/movements — movement manual/adjustment (API_CONTRACT §5.2). */
public record CreateStockMovementRequest(
        @NotNull UUID productId,
        UUID fromLocationId,
        UUID toLocationId,
        @NotNull @Positive Integer qty,
        @NotNull StockCondition condition,
        @NotNull StockMovementType movementType,
        @NotNull StockMovementRef refType,
        String notes
) {
}
