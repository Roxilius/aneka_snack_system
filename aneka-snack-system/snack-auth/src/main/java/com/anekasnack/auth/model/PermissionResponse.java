package com.anekasnack.auth.model;

import java.util.UUID;

/** Response GET /permissions — daftar izin read-only (API_CONTRACT §4.2). */
public record PermissionResponse(
        UUID id,
        String resource,
        String action,
        String description
) {
}
