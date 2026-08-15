package com.anekasnack.stock.controller;

import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.anekasnack.stock.model.ProductionBatchResponse;
import com.anekasnack.stock.service.ProductionBatchService;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = ProductionBatchController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class ProductionBatchControllerTest extends ControllerTestSupport {

    @MockitoBean
    private ProductionBatchService productionBatchService;

    private static final String BODY = """
            {"productId":"%s","qty":200,"batchCode":"B-1","productionDate":"2026-05-27",
             "warehouseLocationId":"%s","createdTz":"Asia/Makassar"}
            """.formatted(UUID.randomUUID(), UUID.randomUUID());

    /** Sama seperti BODY tetapi TANPA createdTz — klien yang lupa mengirimnya. */
    private static final String BODY_TANPA_TZ = """
            {"productId":"%s","qty":200,"batchCode":"B-1","productionDate":"2026-05-27",
             "warehouseLocationId":"%s"}
            """.formatted(UUID.randomUUID(), UUID.randomUUID());

    private ProductionBatchResponse sample() {
        return new ProductionBatchResponse(UUID.randomUUID(), "PB-0526-000001", UUID.randomUUID(),
                200, "B-1", LocalDate.of(2026, 5, 27), null, LocalDateTime.now(), "Asia/Makassar");
    }

    @Test
    void postTanpaTokenDitolak401() throws Exception {
        mockMvc.perform(post("/api/production-batches")
                        .header("X-Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    @Test
    void postTanpaIzinStockMovementDitolak403() throws Exception {
        mockMvc.perform(post("/api/production-batches")
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF", "stock:view"))
                        .header("X-Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    void postDenganIzinBerhasil201() throws Exception {
        when(productionBatchService.create(any(), eq(USER_ID))).thenReturn(sample());

        mockMvc.perform(post("/api/production-batches")
                        .header("Authorization", "Bearer " + tokenDenganIzin("WAREHOUSE_STAFF", "production_batch:create"))
                        .header("X-Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.status").value(201))
                .andExpect(jsonPath("$.data.docNo").value("PB-0526-000001"))
                // Zona pembuatan ikut dikembalikan: klien menampilkan createdAt MEMAKAI
                // zona ini, bukan memaksanya ke WIB.
                .andExpect(jsonPath("$.data.createdTz").value("Asia/Makassar"));
    }

    @Test
    void postTanpaCreatedTzDitolak400() throws Exception {
        // Ditolak, BUKAN diam-diam dianggap Asia/Jakarta. Klien yang lupa mengirim harus
        // ketahuan saat itu juga — bukan setelah ratusan dokumen tersimpan dengan zona
        // yang cuma ditebak dan tak bisa dikoreksi belakangan.
        mockMvc.perform(post("/api/production-batches")
                        .header("Authorization", "Bearer " + tokenDenganIzin("WAREHOUSE_STAFF", "production_batch:create"))
                        .header("X-Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(BODY_TANPA_TZ))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.createdTz").exists());
    }

    @Test
    void postBodyInvalidDitolak400() throws Exception {
        mockMvc.perform(post("/api/production-batches")
                        .header("Authorization", "Bearer " + tokenDenganIzin("WAREHOUSE_STAFF", "production_batch:create"))
                        .header("X-Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"qty\":0}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors").exists());
    }
}
