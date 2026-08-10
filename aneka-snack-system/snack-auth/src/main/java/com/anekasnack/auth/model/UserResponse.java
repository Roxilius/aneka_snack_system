package com.anekasnack.auth.model;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Profil user untuk /auth/me, login, dan list /users (API_CONTRACT §2.3, §4.1).
 * Tidak pernah memuat password_hash.
 */
public record UserResponse(
        UUID id,
        String email,
        String fullName,
        String phone,
        RoleSummary role,
        boolean isActive,
        LocalDateTime lastLoginAt,
        LocalDateTime createdAt
) {

    /** Ringkasan role + izin efektif dalam format {@code resource:action}. */
    public record RoleSummary(String name, List<String> permissions) {
    }
}
