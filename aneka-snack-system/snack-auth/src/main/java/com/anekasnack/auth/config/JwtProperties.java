package com.anekasnack.auth.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * Konfigurasi JWT (API_CONTRACT §2.5): HS256, access 1 jam, refresh 30 hari.
 * Nilai dari application.yml prefix {@code app.jwt}; secret via env JWT_SECRET.
 */
@ConfigurationProperties(prefix = "app.jwt")
public record JwtProperties(
        String secret,
        Duration accessTtl,
        Duration refreshTtl
) {
}
