package com.anekasnack.auth.config;

import com.anekasnack.auth.security.authorization.RolePermissionCache;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.security.session.WebSessionService;
import com.anekasnack.auth.service.RefreshTokenService;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

/**
 * Filter chain FR-AUTH (API_CONTRACT §1.3): /api/auth/login dan
 * /api/auth/refresh permitAll, sisanya wajib Bearer JWT (atau cookie
 * ACCESS_TOKEN untuk web). Stateless — tanpa session, tanpa CSRF token
 * (SameSite=Lax pada cookie menjadi mitigasi CSRF).
 */
@Configuration
@EnableWebSecurity
// Mengaktifkan @PreAuthorize di controller modul mana pun: tiap modul domain
// mengatur otorisasinya sendiri (hasAuthority('resource:action')) tanpa perlu
// menambah aturan URL di sini. Mapping role→izin tetap di tabel
// role_permissions, jadi bisa diubah lewat SQL tanpa deploy ulang.
@EnableMethodSecurity
@EnableConfigurationProperties({JwtProperties.class, AuthCookieProperties.class})
public class SecurityConfig {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http,
                                            JwtDecoder jwtDecoder,
                                            RestAuthenticationEntryPoint entryPoint,
                                            SessionCookieProperties sessionCookieProperties,
                                            WebSessionService webSessionService,
                                            RefreshTokenService refreshTokenService,
                                            RolePermissionCache rolePermissionCache) throws Exception {
        return http
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/refresh").permitAll()
                        .requestMatchers("/error").permitAll()
                        .anyRequest().authenticated())
                .exceptionHandling(e -> e.authenticationEntryPoint(entryPoint))
                .addFilterBefore(new JwtAuthenticationFilter(jwtDecoder, rolePermissionCache),
                        UsernamePasswordAuthenticationFilter.class)
                // Resolusi sesi web opaque HARUS sebelum autentikasi Bearer
                .addFilterBefore(new SessionResolveFilter(sessionCookieProperties,
                                webSessionService, refreshTokenService, jwtDecoder),
                        JwtAuthenticationFilter.class)
                .build();
    }

    /** Cocok dengan seed pgcrypto {@code gen_salt('bf', 10)} → $2a$10$... */
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    JwtEncoder jwtEncoder(JwtProperties props) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(secretKey(props)));
    }

    @Bean
    JwtDecoder jwtDecoder(JwtProperties props) {
        return NimbusJwtDecoder.withSecretKey(secretKey(props))
                .macAlgorithm(MacAlgorithm.HS256)
                .build();
    }

    private static SecretKey secretKey(JwtProperties props) {
        return new SecretKeySpec(props.secret().getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }
}
