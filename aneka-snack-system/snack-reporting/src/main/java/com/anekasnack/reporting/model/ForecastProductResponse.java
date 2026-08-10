package com.anekasnack.reporting.model;

import java.util.UUID;

/**
 * Response GET /forecast/products?period=30|60|90 (API_CONTRACT §14.4).
 * Moving average penjualan; reorderSuggestion = null bila stok masih aman.
 */
public record ForecastProductResponse(
        UUID productId,
        String productName,
        int movingAverage30,
        int currentStock,
        int estimatedDaysCover,
        ReorderSuggestion reorderSuggestion
) {

    public record ReorderSuggestion(int qty, String urgency) {
    }
}
