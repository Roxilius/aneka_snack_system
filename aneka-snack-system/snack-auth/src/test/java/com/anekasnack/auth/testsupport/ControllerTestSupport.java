package com.anekasnack.auth.testsupport;

import com.anekasnack.auth.security.authorization.RolePermissionCache;
import com.anekasnack.auth.security.authorization.RolePermissionCache.UserAccess;
import com.anekasnack.auth.security.session.WebSessionService;
import com.anekasnack.auth.service.RefreshTokenService;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.springframework.beans.factory.annotation.Autowired;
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
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.Mockito.when;

/**
 * Dukungan bersama slice test controller ber-@PreAuthorize — dipakai modul
 * auth sendiri DAN modul lain lewat test-jar snack-auth (dedup 18 Jul 2026;
 * dulu kembar di tiap modul). Mint JWT HS256 lalu muat akses user + izin
 * role lewat mock {@link RolePermissionCache} sehingga rantai otorisasi
 * teruji nyata — bukan @WithMockUser yang melompati filter.
 *
 * <p>Subclass wajib @WebMvcTest dengan properties app.jwt.* dan @Import
 * SecurityConfig + RestAuthenticationEntryPoint + GlobalExceptionHandler
 * (snack-common) + SessionCookieProperties.</p>
 */
public abstract class ControllerTestSupport {

    protected static final String SECRET = "test-secret-untuk-webmvctest-minimal-32-byte-0123456789";
    protected static final UUID USER_ID = UUID.fromString("550e8400-e29b-41d4-a716-446655440000");

    @Autowired
    protected MockMvc mockMvc;

    /** Dipakai JwtAuthenticationFilter: akses user (live) + izin role → authority. */
    @MockitoBean
    protected RolePermissionCache rolePermissionCache;
    @MockitoBean
    protected WebSessionService webSessionService;
    @MockitoBean
    protected RefreshTokenService refreshTokenService;

    /** Token user AKTIF ber-role {@code role} yang izinnya persis {@code permissions}. */
    protected String tokenDenganIzin(String role, String... permissions) {
        when(rolePermissionCache.accessOf(USER_ID))
                .thenReturn(Optional.of(new UserAccess(role, true)));
        when(rolePermissionCache.permissionsOf(role)).thenReturn(List.of(permissions));
        var key = new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        var encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(USER_ID.toString())
                .claim("email", "user@anekasnack.com")
                .claim("role", role)
                .issuedAt(now)
                .expiresAt(now.plus(Duration.ofHours(1)))
                .build();
        return encoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }
}
