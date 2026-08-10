package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.entity.QuotationStatus;

import java.util.UUID;

/** Response POST /walk-in-sales: tiga dokumen sekaligus (API_CONTRACT §10.1). */
public record WalkInSaleResponse(
        QuotationPart quotation,
        InvoicePart invoice,
        ReceiptPart receipt
) {

    public record QuotationPart(UUID id, String docNo, QuotationStatus status, boolean isWalkIn) {
    }

    public record InvoicePart(UUID id, String docNo, long totalAmount, InvoiceStatus status) {
    }

    public record ReceiptPart(
            UUID id, String docNo, long totalAmount, long cashAmount, long transferAmount) {
    }
}
