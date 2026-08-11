package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.InvoiceStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response receipt + alokasi per invoice + bukti transfer (API_CONTRACT §8.5–8.7).
 *
 * @param createdTz zona (id IANA) tempat penerimaan dicatat; {@code receivedAt} di
 *                  atasnya UTC. Klien menampilkan {@code receivedAt} MEMAKAI zona ini,
 *                  sehingga jam di layar sama dengan jam pada kuitansi pelanggan.
 */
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
        List<Evidence> evidences,
        String createdTz
) {

    public record Allocation(
            UUID invoiceId, String invoiceDocNo, long allocatedAmount, InvoiceStatus invoiceStatus) {
    }

    public record Evidence(UUID id, String evidenceUrl, String evidenceType) {
    }
}
