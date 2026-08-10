package com.anekasnack.master.model;

import java.time.LocalDateTime;
import java.util.UUID;

/** Response kategori (API_CONTRACT §4.3). */
public record CategoryResponse(
        UUID id,
        String name,
        String skuPrefix,
        String description,
        LocalDateTime createdAt
) {
}
