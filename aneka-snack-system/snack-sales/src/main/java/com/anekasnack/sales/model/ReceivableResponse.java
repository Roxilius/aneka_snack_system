package com.anekasnack.sales.model;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Response GET /receivables — dihitung {@code ReceivableRepository};
 * status computed: PENDING / PARTIAL / PAID / OVERDUE (API_CONTRACT §13.1).
 */
public record ReceivableResponse(
        UUID outletId,
        String outletName,
        int outstandingInvoiceCount,
        long outstandingAmount,
        long creditBalance,
        long netReceivable,
        LocalDate oldestDueDate,
        String status
) {
}
