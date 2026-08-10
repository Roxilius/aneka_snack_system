package com.anekasnack.sales.model;

import java.time.LocalDateTime;
import java.util.UUID;

/** Response POST /activities/{id}/photos — upload multipart, max 5MB (API_CONTRACT §7.2). */
public record ActivityPhotoResponse(
        UUID id,
        String photoUrl,
        String caption,
        LocalDateTime capturedAt
) {
}
