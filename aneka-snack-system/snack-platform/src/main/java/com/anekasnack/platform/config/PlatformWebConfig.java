package com.anekasnack.platform.config;

import com.anekasnack.common.idempotency.IdempotencyFilter;
import com.anekasnack.common.idempotency.IdempotencyStore;
import org.springframework.boot.security.autoconfigure.web.servlet.SecurityFilterProperties;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Lazy;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import tools.jackson.databind.ObjectMapper;

/**
 * Registrasi filter platform. IdempotencyFilter kini generik (snack-common);
 * store-nya implementasi project ({@code IdempotencyServiceImpl}, tabel
 * idempotency_keys). Filter di-instansiasi di sini, bukan {@code @Component},
 * agar Spring Boot tidak mendaftarkannya dua kali.
 */
@Configuration
public class PlatformWebConfig {

    /**
     * Order tepat setelah filter chain Spring Security
     * ({@link SecurityFilterProperties#DEFAULT_FILTER_ORDER} = -100), sehingga
     * SecurityContext sudah terisi saat idempotency mencatat user_id —
     * rantai Auth → Idempotency (PDD §2.4.4).
     *
     * <p>{@code @Lazy} pada handler mapping memutus siklus: mapping dibangun
     * DispatcherServlet yang juga membutuhkan daftar filter.</p>
     */
    @Bean
    FilterRegistrationBean<IdempotencyFilter> idempotencyFilterRegistration(
            IdempotencyStore idempotencyStore,
            @Lazy RequestMappingHandlerMapping handlerMapping,
            ObjectMapper objectMapper) {
        FilterRegistrationBean<IdempotencyFilter> registration = new FilterRegistrationBean<>(
                new IdempotencyFilter(idempotencyStore, handlerMapping, objectMapper));
        registration.addUrlPatterns("/api/*");
        registration.setOrder(SecurityFilterProperties.DEFAULT_FILTER_ORDER + 100);
        return registration;
    }
}
