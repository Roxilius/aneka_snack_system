package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.FocReason;

import java.util.Map;

/** Agregat GET /foc-transactions untuk laporan Owner (API_CONTRACT §10.A.2). */
public record FocListSummary(
        long totalValue,
        int totalTransactions,
        Map<FocReason, Long> byReason
) {
}
