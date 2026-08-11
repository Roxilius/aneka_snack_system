package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.entity.QuotationStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response quotation (API_CONTRACT §8.1–8.3);
 * invoice = null pada mode konsinyasi (belum di-balance).
 *
 * @param createdTz zona (id IANA) tempat dokumen dibuat; {@code createdAt} di atasnya
 *                  UTC. Klien menampilkan {@code createdAt} MEMAKAI zona ini.
 */
public record QuotationResponse(
        UUID id,
        String docNo,
        UUID activityId,
        UUID outletId,
        UUID tripId,
        boolean isWalkIn,
        QuotationStatus status,
        boolean isReturned,
        long subtotal,
        String notes,
        LocalDateTime createdAt,
        List<Item> items,
        InvoiceSummary invoice,
        String createdTz
) {

    public record Item(UUID productId, int qty, long unitPrice, long subtotal) {
    }

    /** Ringkasan invoice hasil direct sale / balance stock. */
    public record InvoiceSummary(UUID id, String docNo, long totalAmount, InvoiceStatus status) {
    }
}
