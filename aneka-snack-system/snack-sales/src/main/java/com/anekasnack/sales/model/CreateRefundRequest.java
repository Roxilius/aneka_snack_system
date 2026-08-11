package com.anekasnack.sales.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import com.anekasnack.sales.entity.RefundMethod;
import com.anekasnack.stock.client.StockCondition;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import java.util.List;
import java.util.UUID;

/**
 * Request POST /refunds — idempotent (API_CONTRACT §11.1).
 * Tidak berefek apa pun sampai Owner approve (FR-REFUND-02).
 *
 * @param createdTz zona (id IANA) tempat refund DIAJUKAN, mis. {@code Asia/Makassar}.
 *                  Diisi klien dari perangkatnya, bukan diketik pengguna. Zona
 *                  pengaju di lapangan, bukan zona owner yang menyetujui belakangan
 *                  dari kantor. Waktunya sendiri tetap disimpan UTC.
 */
public record CreateRefundRequest(
        @NotNull UUID invoiceId,
        @NotNull RefundMethod refundMethod,
        UUID tripId,
        @NotBlank String reason,
        @NotEmpty @Valid List<Item> items,
        @NotBlank @ValidTimeZone String createdTz
) {

    public record Item(
            @NotNull UUID productId,
            @NotNull @Positive Integer qty,
            @NotNull @PositiveOrZero Long unitPrice,
            @NotNull StockCondition condition
    ) {
    }
}
