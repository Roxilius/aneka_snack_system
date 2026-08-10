package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.InvoiceStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** Response invoice + items dengan productName hasil join (API_CONTRACT §8.4). */
public record InvoiceResponse(
        UUID id,
        String docNo,
        UUID outletId,
        String outletName,
        long totalAmount,
        long paidAmount,
        long outstandingAmount,
        InvoiceStatus status,
        LocalDateTime issuedAt,
        LocalDate dueDate,
        List<Item> items
) {

    public record Item(
            UUID productId, String productName, int qty, long unitPrice, long subtotal) {
    }
}
