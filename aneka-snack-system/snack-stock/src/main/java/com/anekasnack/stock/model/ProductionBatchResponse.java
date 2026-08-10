package com.anekasnack.stock.model;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/** Response production batch (API_CONTRACT §5.1). */
public record ProductionBatchResponse(
        UUID id,
        String docNo,
        UUID productId,
        int qty,
        String batchCode,
        LocalDate productionDate,
        LocalDate expiryDate,
        LocalDateTime createdAt
) {
}
