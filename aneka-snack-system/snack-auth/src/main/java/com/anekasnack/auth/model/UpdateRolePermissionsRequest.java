package com.anekasnack.auth.model;

import jakarta.validation.constraints.NotEmpty;

import java.util.List;
import java.util.UUID;

/** Request PUT /roles/{id}/permissions — replace seluruh mapping (API_CONTRACT §4.2). */
public record UpdateRolePermissionsRequest(
        @NotEmpty List<UUID> permissionIds
) {
}
