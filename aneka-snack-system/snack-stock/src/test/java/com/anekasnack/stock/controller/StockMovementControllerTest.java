package com.anekasnack.stock.controller;

import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.stock.model.StockMovementResponse;
import com.anekasnack.stock.service.StockMovementService;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = StockMovementController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class StockMovementControllerTest extends ControllerTestSupport {

    @MockitoBean
    private StockMovementService stockMovementService;

    private static final String TRANSFER = """
            {"productId":"%s","fromLocationId":"%s","toLocationId":"%s","qty":30,
             "condition":"GOOD","movementType":"TRANSFER","refType":"MANUAL",
             "createdTz":"Asia/Makassar"}
            """.formatted(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID());

    /** Sama seperti TRANSFER tetapi zonanya bentuk OFFSET, bukan id wilayah. */
    private static final String TRANSFER_TZ_NGAWUR = """
            {"productId":"%s","fromLocationId":"%s","toLocationId":"%s","qty":30,
             "condition":"GOOD","movementType":"TRANSFER","refType":"MANUAL",
             "createdTz":"GMT+7"}
            """.formatted(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID());

    @Test
    void getBalancesTanpaIzinStockViewDitolak403() throws Exception {
        mockMvc.perform(get("/api/stock/movements")
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    void getDenganStockViewBoleh200() throws Exception {
        when(stockMovementService.list(any(), any(), any(), any(), any(), any()))
                .thenReturn(new PageResponse<>(List.of(),
                        new PageResponse.Metadata(0, 20, 0, 0, true, true, true)));

        mockMvc.perform(get("/api/stock/movements")
                        .header("Authorization", "Bearer " + tokenDenganIzin("WAREHOUSE_STAFF", "stock:view")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));
    }

    @Test
    void postStokKurangDipetakan422() throws Exception {
        when(stockMovementService.createManual(any(), eq(USER_ID)))
                .thenThrow(new BusinessException(ErrorCode.STOCK_INSUFFICIENT));

        mockMvc.perform(post("/api/stock/movements")
                        .header("Authorization", "Bearer " + tokenDenganIzin("WAREHOUSE_STAFF", "stock:movement"))
                        .header("X-Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(TRANSFER))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.errors.code").value("STOCK_INSUFFICIENT"));
    }

    @Test
    void postSuksesDicatat200() throws Exception {
        when(stockMovementService.createManual(any(), eq(USER_ID))).thenReturn(
                new StockMovementResponse(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
                        UUID.randomUUID(), 30, com.anekasnack.stock.client.StockCondition.GOOD,
                        com.anekasnack.stock.entity.StockMovementType.TRANSFER,
                        // refId, docNo, notes: movement manual memang tanpa dokumen sumber.
                        com.anekasnack.stock.entity.StockMovementRef.MANUAL, null, null, null,
                        java.time.LocalDateTime.now(), "Asia/Makassar"));

        mockMvc.perform(post("/api/stock/movements")
                        .header("Authorization", "Bearer " + tokenDenganIzin("WAREHOUSE_STAFF", "stock:movement"))
                        .header("X-Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(TRANSFER))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.qty").value(30))
                .andExpect(jsonPath("$.data.createdTz").value("Asia/Makassar"));
    }

    @Test
    void postCreatedTzBentukOffsetDitolak400() throws Exception {
        // "GMT+7" LOLOS ZoneId.of() tapi membuat Intl.DateTimeFormat di klien melempar
        // RangeError. Kalau nilai ini tersimpan, layar akan gagal setiap kali mutasinya
        // dibuka — dan tak bisa dikoreksi tanpa menebak zona yang dimaksud. Karena itu
        // validatornya memakai getAvailableZoneIds(), bukan ZoneId.of().
        mockMvc.perform(post("/api/stock/movements")
                        .header("Authorization", "Bearer " + tokenDenganIzin("WAREHOUSE_STAFF", "stock:movement"))
                        .header("X-Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(TRANSFER_TZ_NGAWUR))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.createdTz").exists());
    }
}
