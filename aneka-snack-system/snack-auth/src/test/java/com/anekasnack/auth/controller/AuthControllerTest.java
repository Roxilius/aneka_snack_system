package com.anekasnack.auth.controller;

import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.authorization.RolePermissionCache;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.security.session.WebSessionData;
import com.anekasnack.auth.security.session.WebSessionService;
import com.anekasnack.auth.model.LoginResponse;
import com.anekasnack.auth.model.TokenResponse;
import com.anekasnack.auth.model.UserResponse;
import com.anekasnack.auth.service.ChangePasswordService;
import com.anekasnack.auth.service.LoginService;
import com.anekasnack.auth.service.LogoutService;
import com.anekasnack.auth.service.MeService;
import com.anekasnack.auth.service.RefreshTokenService;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AuthController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class AuthControllerTest {

    private static final String SECRET = "test-secret-untuk-webmvctest-minimal-32-byte-0123456789";
    private static final UUID USER_ID = UUID.fromString("550e8400-e29b-41d4-a716-446655440000");
    private static final String SID_COOKIE = SessionCookieProperties.INSECURE_NAME; // asnack_sid

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private LoginService loginService;
    @MockitoBean
    private RefreshTokenService refreshTokenService;
    @MockitoBean
    private LogoutService logoutService;
    @MockitoBean
    private MeService meService;
    @MockitoBean
    private ChangePasswordService changePasswordService;
    @MockitoBean
    private WebSessionService webSessionService;
    /** Dipakai JwtAuthenticationFilter untuk memuat izin role jadi authority. */
    @MockitoBean
    private RolePermissionCache rolePermissionCache;

    /** Filter kini membaca role & status LIVE via accessOf, bukan claim JWT. */
    @BeforeEach
    void stubUserAktif() {
        when(rolePermissionCache.accessOf(USER_ID))
                .thenReturn(Optional.of(new RolePermissionCache.UserAccess("OWNER", true)));
    }

    private LoginResponse sampleLoginResponse() {
        return new LoginResponse("access-jwt", "refresh-raw", 3600L, 2_592_000L, sampleUser());
    }

    private UserResponse sampleUser() {
        return new UserResponse(USER_ID, "owner@anekasnack.com", "Bapak Hasan", "+628123456789",
                new UserResponse.RoleSummary(UUID.randomUUID(), "OWNER", List.of("outlet:approve", "receipt:void")),
                true, LocalDateTime.now(), LocalDateTime.now());
    }

    private WebSessionData sessionData(String accessToken) {
        return new WebSessionData(USER_ID, "owner@anekasnack.com", "OWNER",
                accessToken, "refresh-raw", false, "127.0.0.1", "JUnit",
                System.currentTimeMillis());
    }

    private String mintToken(Duration ttl) {
        var key = new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        var encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(USER_ID.toString())
                .claim("email", "owner@anekasnack.com")
                .claim("role", "OWNER")
                .issuedAt(now.minusSeconds(600)) // selalu sebelum exp, termasuk TTL negatif
                .expiresAt(now.plus(ttl))
                .build();
        return encoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }

    // ---------- LOGIN ----------

    @Test
    void loginMobileMengembalikanTokenDiBody() throws Exception {
        when(loginService.execute(any(), any(), any())).thenReturn(sampleLoginResponse());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"owner@anekasnack.com\",\"password\":\"password123\","
                                + "\"platform\":\"MOBILE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.message").value("Login berhasil"))
                .andExpect(jsonPath("$.status").value(200))
                .andExpect(jsonPath("$.data.accessToken").value("access-jwt"))
                .andExpect(jsonPath("$.data.accessExpiresIn").value(3600))
                .andExpect(jsonPath("$.data.user.role.name").value("OWNER"))
                .andExpect(jsonPath("$.data.user.role.permissions[0]").value("outlet:approve"));
    }

    @Test
    void loginWebMembuatOpaqueSessionTanpaTokenDiBody() throws Exception {
        when(loginService.execute(any(), any(), any())).thenReturn(sampleLoginResponse());
        when(webSessionService.createSession(any(), any())).thenReturn("sid-123");

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"owner@anekasnack.com\",\"password\":\"password123\","
                                + "\"platform\":\"WEB\"}"))
                .andExpect(status().isOk())
                .andExpect(cookie().value(SID_COOKIE, "sid-123"))
                .andExpect(cookie().httpOnly(SID_COOKIE, true))
                .andExpect(cookie().maxAge(SID_COOKIE, -1)) // rememberMe=false → session cookie
                .andExpect(jsonPath("$.data.accessToken").doesNotExist())  // NON_NULL
                .andExpect(jsonPath("$.data.refreshToken").doesNotExist())
                .andExpect(jsonPath("$.data.user.email").value("owner@anekasnack.com"));
        verify(webSessionService).createSession(any(), eq(Duration.ofDays(30)));
    }

    @Test
    void loginWebRememberMeMenghasilkanCookiePersisten() throws Exception {
        when(loginService.execute(any(), any(), any())).thenReturn(sampleLoginResponse());
        when(webSessionService.createSession(any(), any())).thenReturn("sid-456");

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"owner@anekasnack.com\",\"password\":\"password123\","
                                + "\"platform\":\"WEB\",\"rememberMe\":true}"))
                .andExpect(status().isOk())
                .andExpect(cookie().maxAge(SID_COOKIE, 2_592_000));
    }

    @Test
    void loginBodyTidakValidDitolak400DenganPetaFieldError() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"bukan-email\",\"password\":\"\",\"platform\":\"WEB\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Validation failed"))
                .andExpect(jsonPath("$.errors.fields.password").exists());
    }

    /**
     * `platform` wajib sejak 11 Agu 2026. Yang dijaga di sini adalah BENTUK
     * penolakannya: 400 dengan nama field, bukan 403 AUTH_PLATFORM_NOT_ALLOWED.
     * Dulu field ini di-default ke MOBILE bila hilang; kalau default itu kembali,
     * owner yang lupa mengirimnya akan ditolak dengan pesan yang menyalahkan
     * platform, padahal yang kurang cuma satu field.
     */
    @Test
    void loginTanpaPlatformDitolak400BukanDianggapMobile() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"owner@anekasnack.com\",\"password\":\"password123\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.platform").exists());
    }

    @Test
    void loginKredensialSalahDitolak401DenganErrorsCode() throws Exception {
        when(loginService.execute(any(), any(), any()))
                .thenThrow(new BusinessException(ErrorCode.AUTH_INVALID_CREDENTIALS));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"owner@anekasnack.com\",\"password\":\"salah\","
                                + "\"platform\":\"WEB\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Email atau password salah"))
                .andExpect(jsonPath("$.errors.code").value("AUTH_INVALID_CREDENTIALS"))
                .andExpect(jsonPath("$.status").value(401));
    }

    /**
     * 403, dan yang penting: TANPA cookie sesi. Penolakan yang terlanjur
     * menetapkan `asnack_sid` akan meninggalkan browser dengan sesi setengah
     * jadi untuk peran yang justru tidak boleh ada di web.
     */
    @Test
    void loginPlatformTidakSesuaiRoleDitolak403TanpaCookieSesi() throws Exception {
        when(loginService.execute(any(), any(), any()))
                .thenThrow(new BusinessException(ErrorCode.AUTH_PLATFORM_NOT_ALLOWED));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"sales@anekasnack.com\",\"password\":\"password123\","
                                + "\"platform\":\"WEB\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.errors.code").value("AUTH_PLATFORM_NOT_ALLOWED"))
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(cookie().doesNotExist(SID_COOKIE));
    }

    // ---------- ME (Bearer + sesi web) ----------

    @Test
    void meTanpaTokenDitolak401TokenInvalid() throws Exception {
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    @Test
    void meDenganBearerValidMengembalikanProfil() throws Exception {
        when(meService.execute(USER_ID)).thenReturn(sampleUser());

        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + mintToken(Duration.ofMinutes(5))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("owner@anekasnack.com"))
                .andExpect(jsonPath("$.data.role.name").value("OWNER"));
    }

    @Test
    void meTokenKadaluwarsaDitolak401TokenExpired() throws Exception {
        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + mintToken(Duration.ofMinutes(-5))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_EXPIRED"));
    }

    @Test
    void meDenganCookieSidValidDisuntikBearerOlehFilter() throws Exception {
        when(webSessionService.getSession("sid-1"))
                .thenReturn(Optional.of(sessionData(mintToken(Duration.ofMinutes(5)))));
        when(meService.execute(USER_ID)).thenReturn(sampleUser());

        mockMvc.perform(get("/api/auth/me").cookie(new Cookie(SID_COOKIE, "sid-1")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("owner@anekasnack.com"));
    }

    @Test
    void meSesiAccessKadaluwarsaDirefreshTransparan() throws Exception {
        String newAccess = mintToken(Duration.ofMinutes(5));
        when(webSessionService.getSession("sid-1"))
                .thenReturn(Optional.of(sessionData(mintToken(Duration.ofMinutes(-5)))));
        when(webSessionService.acquireRefreshLock("sid-1")).thenReturn(true);
        when(refreshTokenService.execute(eq("refresh-raw"), any(), any()))
                .thenReturn(new TokenResponse(newAccess, "refresh-baru", 3600L, 2_592_000L));
        when(meService.execute(USER_ID)).thenReturn(sampleUser());

        mockMvc.perform(get("/api/auth/me").cookie(new Cookie(SID_COOKIE, "sid-1")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("owner@anekasnack.com"));

        verify(webSessionService).updateTokens("sid-1", newAccess, "refresh-baru");
        verify(webSessionService).releaseRefreshLock("sid-1");
    }

    @Test
    void meSesiRefreshGagalMenghapusSesiDanClearCookie() throws Exception {
        when(webSessionService.getSession("sid-1"))
                .thenReturn(Optional.of(sessionData(mintToken(Duration.ofMinutes(-5)))));
        when(webSessionService.acquireRefreshLock("sid-1")).thenReturn(true);
        when(refreshTokenService.execute(eq("refresh-raw"), any(), any()))
                .thenThrow(new BusinessException(ErrorCode.AUTH_REFRESH_INVALID));

        mockMvc.perform(get("/api/auth/me").cookie(new Cookie(SID_COOKIE, "sid-1")))
                .andExpect(status().isUnauthorized())
                .andExpect(cookie().maxAge(SID_COOKIE, 0));

        verify(webSessionService).deleteSession("sid-1");
    }

    // ---------- REFRESH (mobile-only) ----------

    @Test
    void refreshMobileMerotasiToken() throws Exception {
        when(refreshTokenService.execute(eq("refresh-lama"), any(), any()))
                .thenReturn(new TokenResponse("access-baru", "refresh-baru", 3600L, 2_592_000L));

        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"refresh-lama\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").value("access-baru"))
                .andExpect(jsonPath("$.data.refreshToken").value("refresh-baru"));
    }

    @Test
    void refreshTokenInvalidDitolak401() throws Exception {
        when(refreshTokenService.execute(eq("asing"), any(), any()))
                .thenThrow(new BusinessException(ErrorCode.AUTH_REFRESH_INVALID));

        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"asing\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_REFRESH_INVALID"));
    }

    @Test
    void refreshTanpaBodyDitolak400() throws Exception {
        mockMvc.perform(post("/api/auth/refresh"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Validation failed"));
    }

    // ---------- LOGOUT ----------

    @Test
    void logoutDenganSidMenghapusSesiDanCookie() throws Exception {
        mockMvc.perform(post("/api/auth/logout")
                        .header("Authorization", "Bearer " + mintToken(Duration.ofMinutes(5)))
                        .cookie(new Cookie(SID_COOKIE, "sid-9")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Logout berhasil"))
                .andExpect(cookie().maxAge(SID_COOKIE, 0));

        verify(logoutService).execute(USER_ID);
        verify(webSessionService).deleteSession("sid-9");
    }

    // ---------- CHANGE PASSWORD (§4.1, 10 Agu 2026) ----------

    @Test
    void changePasswordTanpaSesiDitolak401() throws Exception {
        // Bukan permitAll seperti /login & /refresh: ia mengganti password ORANG yang
        // sedang login, jadi identitas pemanggilnya harus pasti.
        mockMvc.perform(post("/api/auth/change-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"password123\",\"newPassword\":\"password-baru\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    /** Tak butuh `user:manage`: gudang & sales pun berhak mengganti passwordnya sendiri. */
    @Test
    void changePasswordMeneruskanSidBerjalanAgarTidakIkutDicabut() throws Exception {
        when(webSessionService.getSession("sid-9"))
                .thenReturn(Optional.of(sessionData(mintToken(Duration.ofMinutes(5)))));

        mockMvc.perform(post("/api/auth/change-password")
                        .cookie(new Cookie(SID_COOKIE, "sid-9"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"password123\",\"newPassword\":\"password-baru\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Password berhasil diganti"));

        verify(changePasswordService).execute(eq(USER_ID), any(), eq("sid-9"));
    }

    @Test
    void changePasswordPasswordLamaSalahDipetakan401() throws Exception {
        org.mockito.Mockito.doThrow(new BusinessException(ErrorCode.AUTH_INVALID_CREDENTIALS,
                        "Password saat ini salah"))
                .when(changePasswordService).execute(eq(USER_ID), any(), any());

        mockMvc.perform(post("/api/auth/change-password")
                        .header("Authorization", "Bearer " + mintToken(Duration.ofMinutes(5)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"salah\",\"newPassword\":\"password-baru\"}"))
                .andExpect(status().isUnauthorized())
                // Layar bercabang pada CODE ini untuk menempelkan pesan ke isian
                // "Password saat ini" — bukan pada string pesannya.
                .andExpect(jsonPath("$.errors.code").value("AUTH_INVALID_CREDENTIALS"));
    }

    @Test
    void changePasswordBaruTerlaluPendekDitolak400() throws Exception {
        mockMvc.perform(post("/api/auth/change-password")
                        .header("Authorization", "Bearer " + mintToken(Duration.ofMinutes(5)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"password123\",\"newPassword\":\"12345\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.newPassword").exists());
    }
}
