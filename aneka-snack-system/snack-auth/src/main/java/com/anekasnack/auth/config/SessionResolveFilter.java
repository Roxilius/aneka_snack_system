package com.anekasnack.auth.config;

import com.anekasnack.auth.model.TokenResponse;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.security.session.WebSessionData;
import com.anekasnack.auth.security.session.WebSessionService;
import com.anekasnack.auth.service.RefreshTokenService;
import com.anekasnack.common.exception.BusinessException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidationException;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;
import java.util.Enumeration;
import java.util.List;
import java.util.Optional;

/**
 * Resolusi opaque session web — padanan SessionResolveFilter gateway
 * Haos-Ek, berjalan in-process karena modular monolith (PDD §2.4.1):
 * <ol>
 *   <li>Ada header Authorization → mobile/direct, lewatkan.</li>
 *   <li>Ada cookie sid → ambil sesi Redis; access token masih hidup →
 *       suntik {@code Authorization: Bearer} untuk {@link JwtAuthenticationFilter}.</li>
 *   <li>Access expired → transparent refresh single-flight: pemegang lock
 *       merotasi via {@link RefreshTokenService} (in-process, tanpa HTTP
 *       self-call) lalu update sesi; request lain menunggu hasilnya.</li>
 *   <li>Refresh gagal → sesi dihapus + cookie di-clear → 401 dari entry point.</li>
 * </ol>
 *
 * <p>Sengaja BUKAN {@code @Component} — alasan sama dengan
 * {@link JwtAuthenticationFilter}; instansiasi hanya di {@link SecurityConfig}.</p>
 */
@Slf4j
@RequiredArgsConstructor
public class SessionResolveFilter extends OncePerRequestFilter {

    private static final int WAIT_MAX_RETRIES = 6;
    private static final long WAIT_INTERVAL_MS = 150;

    private final SessionCookieProperties cookieProperties;
    private final WebSessionService webSessionService;
    private final RefreshTokenService refreshTokenService;
    private final JwtDecoder jwtDecoder;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        if (request.getHeader(HttpHeaders.AUTHORIZATION) != null) {
            filterChain.doFilter(request, response);
            return;
        }
        String sid = resolveSid(request);
        if (sid == null) {
            filterChain.doFilter(request, response);
            return;
        }
        Optional<WebSessionData> session = webSessionService.getSession(sid);
        if (session.isEmpty()) {
            filterChain.doFilter(request, response);
            return;
        }

        WebSessionData data = session.get();
        if (!isExpired(data.accessToken())) {
            filterChain.doFilter(withBearer(request, data.accessToken()), response);
            return;
        }

        String refreshedAccess = refreshSession(sid, data, request);
        if (refreshedAccess != null) {
            filterChain.doFilter(withBearer(request, refreshedAccess), response);
        } else {
            response.addHeader(HttpHeaders.SET_COOKIE, cookieProperties.clear().toString());
            filterChain.doFilter(request, response); // tanpa auth → 401 entry point
        }
    }

    private String resolveSid(HttpServletRequest request) {
        if (request.getCookies() == null) {
            return null;
        }
        for (Cookie cookie : request.getCookies()) {
            if (cookieProperties.name().equals(cookie.getName()) && !cookie.getValue().isBlank()) {
                return cookie.getValue();
            }
        }
        return null;
    }

    private boolean isExpired(String accessToken) {
        try {
            jwtDecoder.decode(accessToken);
            return false;
        } catch (JwtValidationException e) {
            return true;
        } catch (JwtException e) {
            // Token rusak diperlakukan seperti expired agar sesi dirotasi/dibersihkan
            log.debug("Access token sesi web tidak valid: {}", e.getMessage());
            return true;
        }
    }

    /**
     * Single-flight: hanya pemegang lock yang merotasi refresh token
     * (GETDEL — pemakaian ganda akan gagal); request lain menunggu sesi
     * ter-update. Null = refresh gagal, sesi sudah dibersihkan.
     */
    private String refreshSession(String sid, WebSessionData data, HttpServletRequest request) {
        if (webSessionService.acquireRefreshLock(sid)) {
            try {
                TokenResponse tokens = refreshTokenService.execute(data.refreshToken(),
                        request.getRemoteAddr(), request.getHeader(HttpHeaders.USER_AGENT));
                webSessionService.updateTokens(sid, tokens.accessToken(), tokens.refreshToken());
                log.debug("Transparent refresh sukses untuk sesi web user {}", data.userId());
                return tokens.accessToken();
            } catch (BusinessException e) {
                log.warn("Transparent refresh gagal ({}); sesi web dihapus", e.getCode());
                webSessionService.deleteSession(sid);
                return null;
            } finally {
                webSessionService.releaseRefreshLock(sid);
            }
        }
        return waitForRefreshedSession(sid, data.accessToken());
    }

    private String waitForRefreshedSession(String sid, String staleAccessToken) {
        for (int i = 0; i < WAIT_MAX_RETRIES; i++) {
            try {
                Thread.sleep(WAIT_INTERVAL_MS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return null;
            }
            Optional<WebSessionData> refreshed = webSessionService.getSession(sid);
            if (refreshed.isEmpty()) {
                return null; // pemegang lock menghapus sesi (refresh gagal)
            }
            if (!refreshed.get().accessToken().equals(staleAccessToken)) {
                return refreshed.get().accessToken();
            }
        }
        return null;
    }

    /** Suntik Authorization: Bearer tanpa mengubah request asli. */
    private static HttpServletRequest withBearer(HttpServletRequest request, String accessToken) {
        String bearer = "Bearer " + accessToken;
        return new HttpServletRequestWrapper(request) {
            @Override
            public String getHeader(String name) {
                return HttpHeaders.AUTHORIZATION.equalsIgnoreCase(name)
                        ? bearer : super.getHeader(name);
            }

            @Override
            public Enumeration<String> getHeaders(String name) {
                return HttpHeaders.AUTHORIZATION.equalsIgnoreCase(name)
                        ? Collections.enumeration(List.of(bearer)) : super.getHeaders(name);
            }
        };
    }
}
