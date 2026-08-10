package com.anekasnack.sales.model;

import java.time.LocalDateTime;
import java.util.UUID;

/** Response GET /customer-credit-balances/{outletId} (API_CONTRACT §13.3). */
public record CustomerCreditBalanceResponse(
        UUID outletId,
        long balance,
        LocalDateTime lastUpdatedAt
) {
}
