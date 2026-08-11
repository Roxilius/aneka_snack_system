package com.anekasnack.trip.model;

import com.anekasnack.trip.entity.ExpenseCategory;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Response expense (API_CONTRACT §12.1).
 *
 * @param createdTz zona (id IANA) tempat biaya dicatat; {@code spentAt} di atasnya UTC.
 *                  Klien menampilkan {@code spentAt} MEMAKAI zona ini.
 */
public record ExpenseResponse(
        UUID id,
        String docNo,
        UUID tripId,
        ExpenseCategory category,
        long amount,
        String photoUrl,
        LocalDateTime spentAt,
        String notes,
        String createdTz
) {
}
