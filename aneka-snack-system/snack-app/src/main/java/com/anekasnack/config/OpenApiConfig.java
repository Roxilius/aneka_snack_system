package com.anekasnack.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Dokumentasi OpenAPI (Swagger UI di {@code /swagger-ui.html},
 * spec di {@code /v3/api-docs}).
 *
 * <p>Berada di modul perakit karena springdoc memindai controller seluruh
 * modul; menaruhnya di salah satu modul domain akan menyeret dependency
 * springdoc ke modul yang tidak membutuhkannya (PDD §2.4.1).</p>
 *
 * <p>Skema keamanan yang didaftarkan hanya <b>bearerAuth</b> — klien mobile
 * (API_CONTRACT §1.3). Klien web memakai cookie sesi opaque {@code asnack_sid}
 * yang dikirim browser otomatis, sehingga tidak perlu (dan tidak bisa)
 * diisikan lewat tombol Authorize.</p>
 */
@Configuration
public class OpenApiConfig {

    @Bean
    OpenAPI anekaSnackOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("Aneka Snack Minang API")
                        .version("v2.1")
                        .description("""
                                Sistem Inventory & Penjualan UMKM Aneka Snack Minang.

                                Semua response memakai envelope ApiResponse (API_CONTRACT §1.1);
                                kegagalan membawa kode mesin di `errors.code` (§16.2).

                                Endpoint mutating yang krusial terhadap duplikat menuntut header
                                `X-Idempotency-Key` berisi UUID v4 (§3): key yang sama mengembalikan
                                response tersimpan tanpa mengeksekusi ulang business logic (TTL 24 jam),
                                dan key yang sama dengan body berbeda ditolak 409."""))
                .components(new Components().addSecuritySchemes("bearerAuth",
                        new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")
                                .description("Access token dari POST /api/auth/login")))
                .addSecurityItem(new SecurityRequirement().addList("bearerAuth"));
    }
}
