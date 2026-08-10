package com.anekasnack.sales.model;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.util.List;
import java.util.UUID;

/**
 * Request POST /balance-stock — idempotent (API_CONTRACT §9.1).
 * Quotation PENDING: qty laku = qty_quotation − (good+obbf+spoiled),
 * auto-create invoice, quotation → SUCCESS + is_returned.
 * Quotation SUCCESS: hanya stock return, tanpa invoice baru.
 */
public record BalanceStockRequest(
        @NotNull UUID activityId,
        @NotNull UUID quotationId,
        @NotEmpty @Valid List<ReturnItem> returnItems,
        String notes
) {

    public record ReturnItem(
            @NotNull UUID productId,
            @NotNull @PositiveOrZero Integer qtyGood,
            @NotNull @PositiveOrZero Integer qtyObbf,
            @NotNull @PositiveOrZero Integer qtySpoiled
    ) {
    }
}
