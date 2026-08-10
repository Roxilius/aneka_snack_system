package com.anekasnack.reporting.model;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** Response GET /dashboard/warehouse (API_CONTRACT §14.2). */
public record WarehouseDashboardResponse(
        int totalProducts,
        long totalStockValue,
        TodayMovements todayMovements,
        List<LowStockItem> lowStockItems,
        List<RecentMovement> recentMovements
) {

    public record TodayMovements(int in, int out, int adjustment) {
    }

    public record LowStockItem(UUID productId, String name, int qty, int threshold) {
    }

    public record RecentMovement(
            UUID id, UUID productId, String productName, int qty,
            String movementType, String refType, LocalDateTime createdAt) {
    }
}
