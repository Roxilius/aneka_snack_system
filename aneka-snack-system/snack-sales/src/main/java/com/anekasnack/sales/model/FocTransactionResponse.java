package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.FocReason;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response FOC + items + photos (API_CONTRACT §10.A.1–10.A.3).
 *
 * @param createdTz zona (id IANA) tempat pemberian dicatat; {@code givenAt} di atasnya
 *                  UTC. Klien menampilkan {@code givenAt} MEMAKAI zona ini.
 */
public record FocTransactionResponse(
        UUID id,
        String docNo,
        UUID activityId,
        UUID outletId,
        UUID tripId,
        boolean isWalkIn,
        String recipientName,
        FocReason reason,
        long totalValue,
        String notes,
        LocalDateTime givenAt,
        List<Item> items,
        List<Photo> photos,
        String createdTz
) {

    public record Item(
            UUID productId, String productName, int qty, long unitPrice, long subtotal) {
    }

    public record Photo(UUID id, String photoUrl) {
    }
}
