package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.InvoiceStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** Response receipt + alokasi per invoice + bukti transfer (API_CONTRACT §8.5–8.7). */
public record ReceiptResponse(
        UUID id,
        String docNo,
        UUID outletId,
        UUID tripId,
        boolean isWalkIn,
        long totalAmount,
        long cashAmount,
        long transferAmount,
        String transferRef,
        LocalDateTime receivedAt,
        List<Allocation> allocations,
        List<Evidence> evidences
) {

    public record Allocation(
            UUID invoiceId, String invoiceDocNo, long allocatedAmount, InvoiceStatus invoiceStatus) {
    }

    public record Evidence(UUID id, String evidenceUrl, String evidenceType) {
    }
}
