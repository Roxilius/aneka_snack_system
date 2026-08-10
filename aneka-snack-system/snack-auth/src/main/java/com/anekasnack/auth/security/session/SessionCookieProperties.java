package com.anekasnack.auth.security.session;

import com.anekasnack.auth.config.AuthCookieProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * Cookie session ID opaque untuk klien web — padanan SessionCookieProperties
 * Haos-Ek ({@code common.security.session}). Produksi (cookie-secure=true)
 * memakai prefix {@code __Host-} (wajib Secure, Path=/, tanpa Domain);
 * dev HTTP memakai nama polos. {@code maxAge == null} → session cookie
 * (hilang saat browser ditutup, dipakai bila rememberMe=false).
 */
@Component
@RequiredArgsConstructor
public class SessionCookieProperties {

    public static final String SECURE_NAME = "__Host-asnack_sid";
    public static final String INSECURE_NAME = "asnack_sid";

    private final AuthCookieProperties properties;

    public String name() {
        return properties.cookieSecure() ? SECURE_NAME : INSECURE_NAME;
    }

    public ResponseCookie build(String sid, Duration maxAge) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(name(), sid)
                .httpOnly(true)
                .secure(properties.cookieSecure())
                .sameSite("Lax")
                .path("/");
        if (maxAge != null) {
            builder.maxAge(maxAge);
        }
        return builder.build();
    }

    public ResponseCookie clear() {
        return ResponseCookie.from(name(), "")
                .httpOnly(true)
                .secure(properties.cookieSecure())
                .sameSite("Lax")
                .path("/")
                .maxAge(Duration.ZERO)
                .build();
    }
}
