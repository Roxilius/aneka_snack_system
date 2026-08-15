package com.anekasnack.stock.model;

import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.client.StockLocationType;

import java.time.LocalDateTime;
import java.util.UUID;

/** Response GET /stock/balances, dengan nama produk & lokasi hasil join (API_CONTRACT §5.3). */
public record StockBalanceResponse(
        UUID productId,
        String productName,
        UUID locationId,
        String locationName,
        StockLocationType locationType,
        StockCondition condition,
        int qty,
        LocalDateTime lastMovementAt
) {
}
