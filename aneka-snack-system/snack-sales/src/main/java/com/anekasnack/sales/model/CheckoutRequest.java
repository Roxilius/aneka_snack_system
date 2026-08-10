package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.FocReason;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import java.util.List;
import java.util.UUID;

/**
 * Request POST /checkout — step finalisasi wajib setelah payment/walk-in,
 * idempotent (API_CONTRACT §10.A). context=ACTIVITY → activityId wajib,
 * menutup activity (COMPLETED). FOC opsional; bila items ≥ 1 wajib minimal
 * 1 foto (FOC_PHOTO_REQUIRED) dan stok van harus cukup (STOCK_INSUFFICIENT).
 */
public record CheckoutRequest(
        @NotNull Context context,
        UUID activityId,
        UUID walkInTripId,
        UUID walkInReceiptId,
        String recipientName,
        String recipientPhone,
        @Valid FocPayload foc
) {

    public enum Context { ACTIVITY, WALK_IN }

    public record FocPayload(
            @Valid List<Item> items,
            FocReason reason,
            String notes,
            List<String> photoUrls
    ) {

        public record Item(
                @NotNull UUID productId,
                @NotNull @Positive Integer qty,
                @NotNull @PositiveOrZero Long unitPrice
        ) {
        }
    }
}
