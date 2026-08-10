package com.anekasnack.auth.controller;

import com.anekasnack.auth.config.JwtProperties;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.security.session.WebSessionData;
import com.anekasnack.auth.security.session.WebSessionService;
import com.anekasnack.auth.model.ChangePasswordRequest;
import com.anekasnack.auth.model.LoginRequest;
import com.anekasnack.auth.model.LoginResponse;
import com.anekasnack.auth.model.RefreshTokenRequest;
import com.anekasnack.auth.model.TokenResponse;
import com.anekasnack.auth.model.UserResponse;
import com.anekasnack.auth.service.ChangePasswordService;
import com.anekasnack.auth.service.LoginService;
import com.anekasnack.auth.service.LogoutService;
import com.anekasnack.auth.service.MeService;
import com.anekasnack.auth.service.RefreshTokenService;
import com.anekasnack.common.web.ApiResponse;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.UUID;

/**
 * Endpoint FR-AUTH (API_CONTRACT §2). Controller tipis, satu service per
 * use case (pola AuthController Haos-Ek). Login WEB membangun opaque
 * session: JWT disimpan di Redis, browser hanya menerima cookie sid,
 * response body di-strip token (NON_NULL → field hilang dari JSON).
 * Refresh endpoint hanya untuk MOBILE — sesi web di-refresh transparan
 * oleh SessionResolveFilter.
 */
@Slf4j
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Tag(name = "Auth Management")
public class AuthController {

    private final LoginService loginService;
    private final RefreshTokenService refreshTokenService;
    private final LogoutService logoutService;
    private final MeService meService;
    private final ChangePasswordService changePasswordService;
    private final WebSessionService webSessionService;
    private final SessionCookieProperties sessionCookieProperties;
    private final JwtProperties jwtProperties;

    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(@Valid @RequestBody LoginRequest request,
                                            HttpServletRequest http, HttpServletResponse response) {
        log.info("Permintaan login diterima: {} (platform {})", request.email(), request.platform());
        LoginResponse result = loginService.execute(request,
                http.getRemoteAddr(), http.getHeader(HttpHeaders.USER_AGENT));
        if (request.platform() == LoginRequest.Platform.WEB) {
            result = establishWebSession(request, result, http, response);
        }
        return ApiResponse.ok(result, "Login berhasil", http.getRequestURI());
    }

    @PostMapping("/refresh")
    public ApiResponse<TokenResponse> refresh(@Valid @RequestBody RefreshTokenRequest request,
                                              HttpServletRequest http) {
        log.info("Permintaan refresh token diterima");
        TokenResponse result = refreshTokenService.execute(request.refreshToken(),
                http.getRemoteAddr(), http.getHeader(HttpHeaders.USER_AGENT));
        return ApiResponse.ok(result, "Token diperbarui", http.getRequestURI());
    }

    @GetMapping("/me")
    public ApiResponse<UserResponse> me(Authentication authentication, HttpServletRequest http) {
        UserResponse profile = meService.execute(UUID.fromString(authentication.getName()));
        return ApiResponse.ok(profile, "Operation successful", http.getRequestURI());
    }

    @PostMapping("/logout")
    public ApiResponse<Void> logout(Authentication authentication,
                                    @CookieValue(name = SessionCookieProperties.SECURE_NAME, required = false)
                                    String secureSid,
                                    @CookieValue(name = SessionCookieProperties.INSECURE_NAME, required = false)
                                    String insecureSid,
                                    HttpServletRequest http, HttpServletResponse response) {
        log.info("Permintaan logout diterima");
        logoutService.execute(UUID.fromString(authentication.getName()));
        String sid = secureSid != null ? secureSid : insecureSid;
        if (sid != null && !sid.isBlank()) {
            webSessionService.deleteSession(sid);
            response.addHeader(HttpHeaders.SET_COOKIE, sessionCookieProperties.clear().toString());
        }
        return ApiResponse.ok(null, "Logout berhasil", http.getRequestURI());
    }

    /**
     * Ganti password DIRI SENDIRI (API_CONTRACT §4.1) — {@code isAuthenticated}, bukan
     * {@code user:manage}: staf gudang & sales tidak boleh mengelola user, tapi setiap
     * orang berhak mengganti passwordnya sendiri.
     *
     * <p>sid dibaca lewat {@code @CookieValue} (pola yang sama dengan
     * {@link #logout}) lalu diteruskan sebagai "sesi yang dikecualikan" — tanpa itu,
     * pengguna akan terlempar keluar oleh aksinya sendiri. Klien MOBILE tidak
     * mengirim cookie apa pun, jadi sid-nya null dan SELURUH sesinya dicabut.</p>
     */
    @PostMapping("/change-password")
    public ApiResponse<Void> changePassword(
            @Valid @RequestBody ChangePasswordRequest request,
            Authentication authentication,
            @CookieValue(name = SessionCookieProperties.SECURE_NAME, required = false)
            String secureSid,
            @CookieValue(name = SessionCookieProperties.INSECURE_NAME, required = false)
            String insecureSid,
            HttpServletRequest http) {
        String sid = secureSid != null ? secureSid : insecureSid;
        changePasswordService.execute(UUID.fromString(authentication.getName()), request, sid);
        return ApiResponse.ok(null, "Password berhasil diganti", http.getRequestURI());
    }

    /**
     * Simpan JWT server-side di Redis, set cookie sid opaque, dan kembalikan
     * response tanpa token — JWT tidak pernah sampai ke browser (pola
     * establishWebSession Haos-Ek). rememberMe=true → cookie persisten;
     * false → session cookie (hilang saat browser ditutup).
     */
    private LoginResponse establishWebSession(LoginRequest request, LoginResponse result,
                                              HttpServletRequest http, HttpServletResponse response) {
        Duration ttl = jwtProperties.refreshTtl();
        String sid = webSessionService.createSession(new WebSessionData(
                result.user().id(), result.user().email(), result.user().role().name(),
                result.accessToken(), result.refreshToken(), request.rememberMe(),
                http.getRemoteAddr(), http.getHeader(HttpHeaders.USER_AGENT),
                System.currentTimeMillis()), ttl);
        Duration cookieMaxAge = Boolean.TRUE.equals(request.rememberMe()) ? ttl : null;
        response.addHeader(HttpHeaders.SET_COOKIE,
                sessionCookieProperties.build(sid, cookieMaxAge).toString());
        return result.stripTokens();
    }
}
