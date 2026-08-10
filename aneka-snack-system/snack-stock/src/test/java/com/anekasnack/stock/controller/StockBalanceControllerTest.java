package com.anekasnack.stock.controller;

import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.anekasnack.stock.model.LowStockItemResponse;
import com.anekasnack.stock.service.StockBalanceService;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.List;
import java.util.UUID;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = StockBalanceController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class StockBalanceControllerTest extends ControllerTestSupport {

    @MockitoBean
    private StockBalanceService stockBalanceService;

    @Test
    void getTanpaTokenDitolak401() throws Exception {
        mockMvc.perform(get("/api/stock/balances"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    @Test
    void getTanpaStockViewDitolak403() throws Exception {
        mockMvc.perform(get("/api/stock/balances")
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    void lowStockDenganStockViewBoleh200() throws Exception {
        when(stockBalanceService.lowStock()).thenReturn(List.of(
                new LowStockItemResponse(UUID.randomUUID(), "Keripik Sanjai", 10, 50)));

        mockMvc.perform(get("/api/stock/balances/low-stock")
                        .header("Authorization", "Bearer " + tokenDenganIzin("WAREHOUSE_STAFF", "stock:view")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].name").value("Keripik Sanjai"))
                .andExpect(jsonPath("$.data[0].qty").value(10));
    }
}
