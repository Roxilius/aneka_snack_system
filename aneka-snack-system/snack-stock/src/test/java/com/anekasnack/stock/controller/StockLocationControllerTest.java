package com.anekasnack.stock.controller;

import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.model.StockLocationResponse;
import com.anekasnack.stock.service.StockLocationService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = StockLocationController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class StockLocationControllerTest extends ControllerTestSupport {

    @MockitoBean
    private StockLocationService stockLocationService;

    @Test
    void tanpaTokenDitolak401() throws Exception {
        mockMvc.perform(get("/api/stock/locations"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    @Test
    void tanpaStockViewDitolak403() throws Exception {
        mockMvc.perform(get("/api/stock/locations")
                        .header("Authorization", "Bearer " + tokenDenganIzin("WAREHOUSE_STAFF")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    @DisplayName("filter type=VAN diteruskan sebagai enum, bukan diabaikan diam-diam")
    void filterTypeDiteruskan() throws Exception {
        when(stockLocationService.list(StockLocationType.VAN, true)).thenReturn(List.of(
                new StockLocationResponse(UUID.randomUUID(), StockLocationType.VAN,
                        "Van Sales A", UUID.randomUUID(), true)));

        mockMvc.perform(get("/api/stock/locations?type=VAN&isActive=true")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "stock:view")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].name").value("Van Sales A"))
                .andExpect(jsonPath("$.data[0].type").value("VAN"));

        verify(stockLocationService).list(StockLocationType.VAN, true);
    }

    @Test
    @DisplayName("sales boleh membaca — ia butuh daftar van & loket titip di lapangan")
    void salesDenganStockViewBoleh200() throws Exception {
        when(stockLocationService.list(isNull(), isNull())).thenReturn(List.of());

        mockMvc.perform(get("/api/stock/locations")
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF", "stock:view")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isArray());
    }

    @Test
    @DisplayName("type bukan anggota enum → 400 bernama field, bukan 500")
    void typeSalahBentukDitolak400() throws Exception {
        mockMvc.perform(get("/api/stock/locations?type=GUDANG")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "stock:view")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.type").exists());
    }
}
