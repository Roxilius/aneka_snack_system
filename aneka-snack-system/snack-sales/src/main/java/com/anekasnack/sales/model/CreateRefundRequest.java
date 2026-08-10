package com.anekasnack.sales.model;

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
 */
public record CreateRefundRequest(
        @NotNull UUID invoiceId,
        @NotNull RefundMethod refundMethod,
        UUID tripId,
        @NotBlank String reason,
        @NotEmpty @Valid List<Item> items
) {

    public record Item(
            @NotNull UUID productId,
            @NotNull @Positive Integer qty,
            @NotNull @PositiveOrZero Long unitPrice,
            @NotNull StockCondition condition
    ) {
    }
}
