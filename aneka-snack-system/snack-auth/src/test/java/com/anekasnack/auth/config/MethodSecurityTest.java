package com.anekasnack.auth.config;

import com.anekasnack.auth.security.authorization.RolePermissionCache;
import com.anekasnack.auth.security.authorization.RolePermissionCache.UserAccess;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.security.session.WebSessionService;
import com.anekasnack.auth.service.RefreshTokenService;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Membuktikan rantai otorisasi utuh: claim {@code role} pada JWT → izin dari
 * {@link RolePermissionCache} → authority → {@code @PreAuthorize} → envelope
 * 403 {@code PERMISSION_DENIED} dari GlobalExceptionHandler.
 */
@WebMvcTest(controllers = MethodSecurityTest.ProbeController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class, GlobalExceptionHandler.class,
        SessionCookieProperties.class, MethodSecurityTest.ProbeController.class})
class MethodSecurityTest {

    private static final String SECRET = "test-secret-untuk-webmvctest-minimal-32-byte-0123456789";
    private static final UUID USER_ID = UUID.fromString("550e8400-e29b-41d4-a716-446655440000");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private RolePermissionCache rolePermissionCache;
    @MockitoBean
    private WebSessionService webSessionService;
    @MockitoBean
    private RefreshTokenService refreshTokenService;

    /** Filter membaca role & status dari accessOf, bukan claim JWT. */
    private void userAktifDenganRole(String role) {
        when(rolePermissionCache.accessOf(USER_ID))
                .thenReturn(Optional.of(new UserAccess(role, true)));
    }

    private String mintToken() {
        var key = new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        var encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(USER_ID.toString())
                .claim("email", "owner@anekasnack.com")
                .claim("role", "OWNER")
                .issuedAt(now)
                .expiresAt(now.plus(Duration.ofHours(1)))
                .build();
        return encoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }

    @Test
    void izinRoleDimuatKeSecurityContextSebagaiAuthority() throws Exception {
        userAktifDenganRole("OWNER");
        when(rolePermissionCache.permissionsOf("OWNER")).thenReturn(List.of("product:create"));

        mockMvc.perform(get("/probe/authorities").header("Authorization", "Bearer " + mintToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@ == 'ROLE_OWNER')]").exists())
                .andExpect(jsonPath("$[?(@ == 'product:create')]").exists());
    }

    @Test
    void punyaIzinMakaBoleh() throws Exception {
        userAktifDenganRole("OWNER");
        when(rolePermissionCache.permissionsOf("OWNER")).thenReturn(List.of("product:create"));

        mockMvc.perform(get("/probe/butuh-product-create").header("Authorization", "Bearer " + mintToken()))
                .andExpect(status().isOk());
    }

    /** Tanpa izin → 403 ber-envelope, bukan halaman error default Boot. */
    @Test
    void tanpaIzinDitolak403DenganErrorsCode() throws Exception {
        userAktifDenganRole("OWNER");
        when(rolePermissionCache.permissionsOf("OWNER")).thenReturn(List.of("product:read"));

        mockMvc.perform(get("/probe/butuh-product-create").header("Authorization", "Bearer " + mintToken()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"))
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void tanpaTokenTetap401() throws Exception {
        mockMvc.perform(get("/probe/butuh-product-create"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    /**
     * Role dibaca LIVE dari accessOf, BUKAN claim JWT: token ber-claim OWNER
     * milik user yang rolenya sudah diganti mendapat authority role barunya
     * — pergantian role berlaku seketika tanpa menunggu token kadaluwarsa.
     */
    @Test
    void gantiRoleBerlakuSeketikaPadaTokenLama() throws Exception {
        userAktifDenganRole("WAREHOUSE_STAFF"); // claim di token tetap OWNER
        when(rolePermissionCache.permissionsOf("WAREHOUSE_STAFF")).thenReturn(List.of("stock:view"));

        mockMvc.perform(get("/probe/authorities").header("Authorization", "Bearer " + mintToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@ == 'ROLE_WAREHOUSE_STAFF')]").exists())
                .andExpect(jsonPath("$[?(@ == 'ROLE_OWNER')]").doesNotExist());
    }

    /** User dinonaktifkan → token lamanya langsung ditolak 401. */
    @Test
    void userNonaktifDitolak401MeskiTokenValid() throws Exception {
        when(rolePermissionCache.accessOf(USER_ID))
                .thenReturn(Optional.of(new UserAccess("OWNER", false)));

        mockMvc.perform(get("/probe/butuh-product-create").header("Authorization", "Bearer " + mintToken()))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    /** User dihapus (soft delete) → token lamanya langsung ditolak 401. */
    @Test
    void userTerhapusDitolak401MeskiTokenValid() throws Exception {
        when(rolePermissionCache.accessOf(USER_ID)).thenReturn(Optional.empty());

        mockMvc.perform(get("/probe/butuh-product-create").header("Authorization", "Bearer " + mintToken()))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    @RestController
    @RequestMapping("/probe")
    static class ProbeController {

        @GetMapping("/authorities")
        List<String> authorities(Authentication authentication) {
            return authentication.getAuthorities().stream().map(Object::toString).toList();
        }

        @PreAuthorize("hasAuthority('product:create')")
        @GetMapping("/butuh-product-create")
        String guarded() {
            return "ok";
        }
    }
}
