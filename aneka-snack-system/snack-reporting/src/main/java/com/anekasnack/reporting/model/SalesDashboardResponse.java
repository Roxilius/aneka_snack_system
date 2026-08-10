package com.anekasnack.reporting.model;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** Response GET /dashboard/sales — untuk sales yang login (API_CONTRACT §14.3). */
public record SalesDashboardResponse(
        long todaySales,
        long monthSales,
        long myOutstandingReceivables,
        int outletsToVisit,
        List<TopProduct> topProductsByMe,
        List<RecentOrder> recentOrders,
        ActiveTrip activeTrip
) {

    public record TopProduct(UUID productId, String productName, long totalQty, long totalRevenue) {
    }

    public record RecentOrder(
            UUID id, String docNo, String outletName, long totalAmount, LocalDateTime issuedAt) {
    }

    public record ActiveTrip(
            UUID id, String routeName, String status, int currentDay, int totalDays) {
    }
}
