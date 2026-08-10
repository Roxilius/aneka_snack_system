package com.anekasnack.auth.service;

import com.anekasnack.auth.config.JwtProperties;
import com.anekasnack.auth.entity.Role;
import com.anekasnack.auth.entity.User;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtValidationException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    private static final String SECRET = "test-secret-untuk-unit-test-minimal-32-byte-0123456789";

    private NimbusJwtDecoder decoder;
    private JwtService jwtService;
    private User user;

    @BeforeEach
    void setUp() {
        jwtService = buildService(Duration.ofHours(1));
        SecretKey key = new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();

        Role role = new Role();
        role.setId(UUID.randomUUID());
        role.setName("OWNER");
        user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail("owner@anekasnack.com");
        user.setRole(role);
    }

    private JwtService buildService(Duration accessTtl) {
        SecretKey key = new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        return new JwtService(new NimbusJwtEncoder(new ImmutableSecret<>(key)),
                new JwtProperties(SECRET, accessTtl, Duration.ofDays(30)));
    }

    @Test
    void accessTokenMemuatClaimsSesuaiKontrak() {
        Jwt jwt = decoder.decode(jwtService.generateAccessToken(user));

        assertThat(jwt.getSubject()).isEqualTo(user.getId().toString());
        assertThat(jwt.getClaimAsString("email")).isEqualTo("owner@anekasnack.com");
        assertThat(jwt.getClaimAsString("role")).isEqualTo("OWNER");
        assertThat(Duration.between(jwt.getIssuedAt(), jwt.getExpiresAt()))
                .isEqualTo(Duration.ofHours(1));
    }

    @Test
    void tokenKadaluwarsaDitolakSebagaiJwtValidationException() {
        // Mint manual: NimbusJwtEncoder menolak exp < iat, jadi TTL negatif
        // tak bisa lewat JwtService. exp -5 menit melewati clock skew 60 detik.
        SecretKey key = new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        var encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(user.getId().toString())
                .issuedAt(now.minusSeconds(600))
                .expiresAt(now.minusSeconds(300))
                .build();
        String expired = encoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();

        assertThatThrownBy(() -> decoder.decode(expired))
                .isInstanceOf(JwtValidationException.class);
    }

    @Test
    void tokenDimanipulasiDitolakSebagaiBadJwt() {
        String tampered = jwtService.generateAccessToken(user) + "xx";

        assertThatThrownBy(() -> decoder.decode(tampered))
                .isInstanceOf(BadJwtException.class);
    }

    @Test
    void opaqueTokenAcakDanUnik() {
        String first = jwtService.generateOpaqueToken();
        String second = jwtService.generateOpaqueToken();

        assertThat(first).isNotEqualTo(second);
        assertThat(first).hasSize(64); // 48 byte → 64 char Base64URL tanpa padding
        assertThat(first).doesNotContain("+", "/", "=");
    }

    @Test
    void sha256HexDeterministikDan64Karakter() {
        String hash = jwtService.sha256Hex("refresh-token-raw");

        assertThat(hash).hasSize(64).matches("[0-9a-f]{64}");
        assertThat(hash).isEqualTo(jwtService.sha256Hex("refresh-token-raw"));
        assertThat(hash).isNotEqualTo(jwtService.sha256Hex("refresh-token-lain"));
    }
}
