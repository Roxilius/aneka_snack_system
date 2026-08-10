package com.anekasnack.sales.model;

/**
 * Request POST /refunds/{id}/approve dan /refunds/{id}/reject — Owner only
 * (API_CONTRACT §11.2–11.3). Approve CASH → outflow trip;
 * approve CREDIT → tambah customer_credit_balances.
 */
public record RefundDecisionRequest(
        String notes
) {
}
