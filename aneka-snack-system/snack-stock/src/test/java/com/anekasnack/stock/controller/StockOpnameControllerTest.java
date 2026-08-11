package com.anekasnack.stock.controller;

import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.anekasnack.stock.entity.OpnameStatus;
import com.anekasnack.stock.model.StockOpnameResponse;
import com.anekasnack.stock.service.StockOpnameService;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = StockOpnameController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class StockOpnameControllerTest extends ControllerTestSupport {

    @MockitoBean
    private StockOpnameService stockOpnameService;

    private static final String BODY = """
            {"locationId":"%s","opnameDate":"2026-05-27","createdTz":"Asia/Makassar",
             "items":[{"productId":"%s","condition":"GOOD","actualQty":80}]}
            """.formatted(UUID.randomUUID(), UUID.randomUUID());

    /** Sama seperti BODY tetapi TANPA createdTz — klien yang lupa mengirimnya. */
    private static final String BODY_TANPA_TZ = """
            {"locationId":"%s","opnameDate":"2026-05-27",
             "items":[{"productId":"%s","condition":"GOOD","actualQty":80}]}
            """.formatted(UUID.randomUUID(), UUID.randomUUID());

    private StockOpnameResponse sample() {
        return new StockOpnameResponse(UUID.randomUUID(), "OP-0526-000001", UUID.randomUUID(),
                LocalDate.of(2026, 5, 27), OpnameStatus.COMPLETED, List.of(), "Asia/Makassar");
    }

    @Test
    void postTanpaIzinStockOpnameDitolak403() throws Exception {
        mockMvc.perform(post("/api/stock/opnames")
                        .header("Authorization", "Bearer " + tokenDenganIzin("WAREHOUSE_STAFF", "stock:movement"))
                        .header("X-Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    void postTanpaTokenDitolak401() throws Exception {
        mockMvc.perform(post("/api/stock/opnames")
                        .header("X-Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    @Test
    void postDenganIzinBerhasil201() throws Exception {
        when(stockOpnameService.create(any(), eq(USER_ID))).thenReturn(sample());

        mockMvc.perform(post("/api/stock/opnames")
                        .header("Authorization", "Bearer " + tokenDenganIzin("WAREHOUSE_STAFF", "stock:opname"))
                        .header("X-Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.docNo").value("OP-0526-000001"))
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.createdTz").value("Asia/Makassar"));
    }

    @Test
    void postTanpaCreatedTzDitolak400() throws Exception {
        // Opname akhir trip van dilakukan sales di tempat dia berada; menganggapnya WIB
        // secara diam-diam justru cacat yang sedang dilunasi.
        mockMvc.perform(post("/api/stock/opnames")
                        .header("Authorization", "Bearer " + tokenDenganIzin("WAREHOUSE_STAFF", "stock:opname"))
                        .header("X-Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(BODY_TANPA_TZ))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.createdTz").exists());
    }
}
