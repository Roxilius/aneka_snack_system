package com.anekasnack.reporting.model;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response GET /dashboard/owner?period=today|month|year (API_CONTRACT §14.1).
 * Agregat lintas modul — data diambil via interface -client tiap domain,
 * sehingga item di sini berdiri sendiri (PDD §2.4.2).
 */
public record OwnerDashboardResponse(
        long totalSales,
        long totalReceivables,
        long totalCashOnHand,
        int activeTrips,
        List<TopProduct> topProducts,
        List<TrendPoint> salesTrend,
        int lowStockCount,
        List<LowStockItem> lowStockItems,
        List<RecentOrder> recentOrders
) {

    public record TopProduct(UUID productId, String productName, long totalQty, long totalRevenue) {
    }

    public record TrendPoint(LocalDate date, long amount) {
    }

    public record LowStockItem(UUID productId, String name, int qty, int threshold) {
    }

    public record RecentOrder(
            UUID id, String docNo, String outletName, long totalAmount, LocalDateTime issuedAt) {
    }
}
