package com.anekasnack.auth.model;

import java.util.List;
import java.util.UUID;

/** Response GET /roles: role + daftar permission-nya (API_CONTRACT §4.2). */
public record RoleResponse(
        UUID id,
        String name,
        String description,
        List<PermissionResponse> permissions
) {
}
