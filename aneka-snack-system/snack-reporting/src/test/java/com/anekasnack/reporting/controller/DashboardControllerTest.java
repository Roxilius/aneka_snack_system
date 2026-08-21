package com.anekasnack.reporting.controller;

import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.anekasnack.reporting.model.OwnerDashboardResponse;
import com.anekasnack.reporting.model.TopSalesResponse;
import com.anekasnack.reporting.model.WarehouseDashboardResponse;
import com.anekasnack.reporting.service.DashboardService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = DashboardController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class DashboardControllerTest extends ControllerTestSupport {

    @MockitoBean
    private DashboardService dashboardService;

    // ── Owner ────────────────────────────────────────────────────────────────

    @Test
    void ownerTanpaTokenDitolak401() throws Exception {
        mockMvc.perform(get("/api/dashboard/owner"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    @Test
    @DisplayName("izin gudang tidak membuka dashboard owner — omzet & piutang bukan haknya")
    void ownerDenganIzinGudangDitolak403() throws Exception {
        mockMvc.perform(get("/api/dashboard/owner")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "dashboard:view_warehouse")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    void ownerDenganIzinnyaBoleh200() throws Exception {
        when(dashboardService.owner(anyString())).thenReturn(ownerDashboard());

        mockMvc.perform(get("/api/dashboard/owner?period=month")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "dashboard:view_owner")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalSales").value(28_500_000L))
                .andExpect(jsonPath("$.data.salesComparison.direction").value("UP"))
                .andExpect(jsonPath("$.data.salesTrend[0].date").value("2026-08-01"))
                .andExpect(jsonPath("$.data.lowStockCount").value(3));
    }

    @Test
    @DisplayName("periode ngawur tetap 200 — layar ringkasan tidak gagal total karena satu kata di URL")
    void periodeNgawurTetap200() throws Exception {
        when(dashboardService.owner(anyString())).thenReturn(ownerDashboard());

        mockMvc.perform(get("/api/dashboard/owner?period=ngawur")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "dashboard:view_owner")))
                .andExpect(status().isOk());

        // Controller meneruskan apa adanya; yang menjatuhkannya ke jendela baku adalah
        // service (DashboardPeriodRange), bukan validasi di boundary.
        verify(dashboardService).owner("ngawur");
    }

    @Test
    @DisplayName("tanpa ?period= jatuh ke month, sama dengan baku frontend")
    void tanpaPeriodeJatuhKeMonth() throws Exception {
        when(dashboardService.owner(anyString())).thenReturn(ownerDashboard());

        mockMvc.perform(get("/api/dashboard/owner")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "dashboard:view_owner")))
                .andExpect(status().isOk());

        verify(dashboardService).owner("month");
    }

    @Test
    @DisplayName("salesComparison null tetap dikirim sebagai null — chip-nya saja yang hilang di layar")
    void salesComparisonBolehNull() throws Exception {
        when(dashboardService.owner(anyString())).thenReturn(new OwnerDashboardResponse(
                0L, null, 0L, 0L, 0, List.of(), List.of(), 0, List.of(), List.of(), List.of()));

        // Sengaja dikirim sebagai null, bukan dihilangkan dari JSON (tanpa @JsonInclude,
        // pola yang sama dengan ForecastProductResponse.reorderSuggestion): field yang
        // hilang tidak bisa dibedakan dari field yang lupa diisi.
        mockMvc.perform(get("/api/dashboard/owner")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "dashboard:view_owner")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.salesComparison").isEmpty());
    }

    // ── Gudang ───────────────────────────────────────────────────────────────

    @Test
    void warehouseTanpaTokenDitolak401() throws Exception {
        mockMvc.perform(get("/api/dashboard/warehouse"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("izin owner-dashboard tidak otomatis membuka dashboard gudang")
    void warehouseDenganIzinOwnerDitolak403() throws Exception {
        mockMvc.perform(get("/api/dashboard/warehouse")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "dashboard:view_owner")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    void warehouseDenganIzinnyaBoleh200() throws Exception {
        when(dashboardService.warehouse()).thenReturn(new WarehouseDashboardResponse(
                18, 245_000_000L,
                new WarehouseDashboardResponse.TodayMovements(8, 15, 1),
                List.of(), List.of()));

        mockMvc.perform(get("/api/dashboard/warehouse")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "dashboard:view_warehouse")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalProducts").value(18))
                .andExpect(jsonPath("$.data.totalStockValue").value(245_000_000L))
                .andExpect(jsonPath("$.data.todayMovements.out").value(15));
    }

    private static OwnerDashboardResponse ownerDashboard() {
        return new OwnerDashboardResponse(
                28_500_000L,
                new OwnerDashboardResponse.SalesComparison(26_300_000L, 2_200_000L, 8.4, "UP"),
                8_400_000L, 12_500_000L, 2,
                List.of(new OwnerDashboardResponse.TopProduct(
                        UUID.randomUUID(), "Keripik Sanjai 100g", 1_250L, 15_000_000L)),
                List.of(new OwnerDashboardResponse.TrendPoint(LocalDate.of(2026, 8, 1), 1_850_000L)),
                3, List.of(), List.of(),
                List.of(new TopSalesResponse(
                        UUID.randomUUID(), "Fajri Khairan Masti", 863_500L)));
    }
}
