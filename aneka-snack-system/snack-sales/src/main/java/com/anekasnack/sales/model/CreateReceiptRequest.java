package com.anekasnack.sales.model;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.util.List;
import java.util.UUID;

/**
 * Request POST /receipts — pembayaran multi-invoice, alokasi FIFO
 * oldest-first di server (API_CONTRACT §8.5). Validasi service:
 * cash+transfer > 0 dan ≤ total outstanding; transfer > 0 wajib
 * transferRef + minimal 1 evidence.
 */
public record CreateReceiptRequest(
        @NotNull UUID outletId,
        @NotNull UUID tripId,
        @NotEmpty List<UUID> selectedInvoiceIds,
        @NotNull @PositiveOrZero Long cashAmount,
        @NotNull @PositiveOrZero Long transferAmount,
        String transferRef,
        String notes,
        List<String> evidenceUrls
) {
}
