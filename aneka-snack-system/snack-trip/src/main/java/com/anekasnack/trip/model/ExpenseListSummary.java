package com.anekasnack.trip.model;

import com.anekasnack.trip.entity.ExpenseCategory;

import java.util.Map;

/** Agregat GET /expenses: total + breakdown per kategori (API_CONTRACT §12.2). */
public record ExpenseListSummary(
        long totalAmount,
        Map<ExpenseCategory, Long> byCategory
) {
}
