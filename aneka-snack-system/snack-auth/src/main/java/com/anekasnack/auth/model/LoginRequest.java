package com.anekasnack.auth.model;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

/**
 * Request POST /auth/login (API_CONTRACT §2.1 + amandemen 16 Jul 2026):
 * {@code platform} menentukan alur token — WEB memakai opaque session
 * cookie (JWT tidak pernah ke browser), MOBILE menerima token di body.
 * Keduanya opsional agar contoh kontrak lama (email+password saja) tetap valid.
 */
public record LoginRequest(
        @NotBlank @Email String email,
        @NotBlank String password,
        Platform platform,
        Boolean rememberMe
) {

    public LoginRequest {
        if (platform == null) {
            platform = Platform.MOBILE;
        }
        if (rememberMe == null) {
            rememberMe = false;
        }
    }

    public enum Platform { WEB, MOBILE }
}
