package com.anekasnack.auth.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Konfigurasi cookie httpOnly untuk klien web (header X-Client-Type: web).
 * {@code cookie-secure} wajib true di production (HTTPS).
 */
@ConfigurationProperties(prefix = "app.auth")
public record AuthCookieProperties(boolean cookieSecure) {
}
