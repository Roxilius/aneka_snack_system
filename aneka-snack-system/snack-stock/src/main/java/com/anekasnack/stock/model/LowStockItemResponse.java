package com.anekasnack.stock.model;

import java.util.UUID;

/**
 * Response GET /stock/balances/low-stock: produk dengan qty GOOD warehouse
 * di bawah low_stock_threshold (API_CONTRACT §5.3).
 */
public record LowStockItemResponse(
        UUID productId,
        String name,
        int qty,
        int threshold
) {
}
