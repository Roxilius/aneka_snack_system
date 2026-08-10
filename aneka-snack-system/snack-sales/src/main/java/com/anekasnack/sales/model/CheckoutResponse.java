package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.ActivityStatus;

import java.util.UUID;

/** Response POST /checkout; foc = null bila checkout tanpa FOC (API_CONTRACT §10.A.1). */
public record CheckoutResponse(
        CheckoutRequest.Context context,
        UUID activityId,
        ActivityStatus activityStatus,
        FocTransactionResponse foc
) {
}
