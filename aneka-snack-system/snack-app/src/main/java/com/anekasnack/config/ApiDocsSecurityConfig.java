package com.anekasnack.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.web.SecurityFilterChain;

/**
 * Kebijakan akses dokumentasi API — milik modul perakit, bukan snack-auth:
 * Swagger mendokumentasikan controller SELURUH modul, sehingga snack-auth
 * tidak perlu (dan tidak boleh) tahu tentangnya. Menaruhnya di sini menjaga
 * {@code SecurityConfig} snack-auth berisi mekanisme autentikasi saja.
 *
 * <p>Rantai terpisah ber-{@link Order} lebih dulu daripada rantai utama
 * snack-auth (yang tanpa {@code @Order} → LOWEST_PRECEDENCE), dan hanya
 * cocok untuk path Swagger; request lain jatuh ke rantai utama dan tetap
 * wajib autentikasi. Sengaja bukan {@code web.ignoring()}, yang membuang
 * seluruh filter chain berikut security header-nya.</p>
 *
 * <p>Dokumentasi dibuka tanpa autentikasi karena isinya bentuk kontrak,
 * bukan data. Batasi atau hapus bean ini bila API tidak publik di production.</p>
 */
@Configuration
public class ApiDocsSecurityConfig {

    @Bean
    @Order(Ordered.HIGHEST_PRECEDENCE)
    SecurityFilterChain apiDocsFilterChain(HttpSecurity http) throws Exception {
        return http
                .securityMatcher("/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs/**")
                .authorizeHttpRequests(auth -> auth.anyRequest().permitAll())
                .csrf(AbstractHttpConfigurer::disable)
                .build();
    }
}
