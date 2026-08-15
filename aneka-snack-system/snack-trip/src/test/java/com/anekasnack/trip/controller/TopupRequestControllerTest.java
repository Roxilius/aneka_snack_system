package com.anekasnack.trip.controller;

import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.anekasnack.trip.service.TopupService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Top-up (§6.3). Izinnya dipisah {@code topup:create} vs {@code topup:fulfill} —
 * yang MENGAJUKAN dan yang MEMENUHI bukan orang yang sama.
 */
@WebMvcTest(controllers = TopupRequestController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class TopupRequestControllerTest extends ControllerTestSupport {

    @MockitoBean
    private TopupService topupService;

    @Test
    void tanpaTokenDitolak401() throws Exception {
        mockMvc.perform(get("/api/topup-requests"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("sales yang mengajukan TIDAK boleh menolak permintaannya sendiri")
    void pengajuTidakBolehMenolak() throws Exception {
        mockMvc.perform(post("/api/topup-requests/" + UUID.randomUUID() + "/reject")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("SALES_STAFF", "topup:create", "topup:read"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"tidak perlu\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    @DisplayName("gudang ber-topup:fulfill tidak boleh MENGAJUKAN permintaan")
    void gudangTidakBolehMengajukan() throws Exception {
        mockMvc.perform(post("/api/topup-requests")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "topup:fulfill", "topup:read"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyAjukan()))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("menolak tanpa alasan → 400 bernama field, bukan diterima diam-diam")
    void tolakTanpaAlasanDitolak400() throws Exception {
        mockMvc.perform(post("/api/topup-requests/" + UUID.randomUUID() + "/reject")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "topup:fulfill"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"   \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.reason").exists());
    }

    @Test
    @DisplayName("tidak ada endpoint 'penuhi' — pemenuhan hanya lewat POST /cargo/shipments")
    void tidakAdaEndpointPenuhi() throws Exception {
        mockMvc.perform(post("/api/topup-requests/" + UUID.randomUUID() + "/fulfill")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "topup:fulfill"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isNotFound());
    }

    private static String bodyAjukan() {
        return "{\"tripId\":\"" + UUID.randomUUID() + "\",\"items\":[{\"productId\":\""
                + UUID.randomUUID() + "\",\"qty\":200}],\"createdTz\":\"Asia/Jakarta\"}";
    }
}
