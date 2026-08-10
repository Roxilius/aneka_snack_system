package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.QuotationStatus;

import java.util.List;
import java.util.UUID;

/**
 * Response POST /balance-stock (API_CONTRACT §9.1);
 * invoice = null bila quotation sudah SUCCESS (retur saja).
 */
public record BalanceStockResponse(
        List<UUID> activityStockReturnIds,
        QuotationResult quotation,
        InvoiceResult invoice
) {

    public record QuotationResult(UUID id, QuotationStatus status, boolean isReturned) {
    }

    public record InvoiceResult(UUID id, String docNo, long totalAmount, List<Item> items) {

        public record Item(UUID productId, int qty, long unitPrice, long subtotal) {
        }
    }
}
