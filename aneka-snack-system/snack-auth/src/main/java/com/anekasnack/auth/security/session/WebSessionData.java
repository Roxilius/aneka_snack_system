package com.anekasnack.auth.security.session;

import java.util.UUID;

/**
 * Payload sesi web di Redis {@code web:session:<sid>} — padanan
 * WebSessionData Haos-Ek ({@code common.security.session}). Menyimpan JWT
 * access + refresh token mentah server-side; browser hanya memegang
 * session ID opaque.
 */
public record WebSessionData(
        UUID userId,
        String email,
        String roleName,
        String accessToken,
        String refreshToken,
        boolean rememberMe,
        String ipAddress,
        String userAgent,
        long createdAt
) {

    /** Salinan dengan pasangan token baru (transparent refresh). */
    public WebSessionData withTokens(String newAccessToken, String newRefreshToken) {
        return new WebSessionData(userId, email, roleName, newAccessToken, newRefreshToken,
                rememberMe, ipAddress, userAgent, createdAt);
    }
}
