package com.anekasnack.auth.model;

import jakarta.validation.constraints.NotBlank;

/** Request POST /auth/refresh (API_CONTRACT §2.2). */
public record RefreshTokenRequest(
        @NotBlank String refreshToken
) {
}
