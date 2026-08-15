package com.anekasnack.trip.controller;

import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.anekasnack.trip.service.TitipService;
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

/** Titip barang (§6.4) — keluarga izin {@code titip:*} milik sales, bukan stock:movement. */
@WebMvcTest(controllers = StockTitipController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class StockTitipControllerTest extends ControllerTestSupport {

    @MockitoBean
    private TitipService titipService;

    @Test
    void tanpaTokenDitolak401() throws Exception {
        mockMvc.perform(get("/api/stock/titips"))
                .andExpect(status().isUnauthorized());
    }

    /**
     * Menegakkan koreksi izin 11 Agu 2026: alur titip dulu disebut memakai
     * {@code stock:movement}, yang TIDAK dimiliki sales — dan memberikannya berarti
     * membuka {@code POST /stock/movements} manual, yaitu kemampuan mengarang mutasi
     * stok sesukanya.
     */
    @Test
    @DisplayName("stock:movement TIDAK memberi hak menitipkan — keluarga izinnya titip:*")
    void stockMovementBukanIzinTitip() throws Exception {
        mockMvc.perform(post("/api/stock/titips")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "stock:movement"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyTitip()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    @DisplayName("titip:create tidak otomatis memberi hak MENGAMBIL titipan")
    void titipCreateBukanTitipPickup() throws Exception {
        mockMvc.perform(post("/api/stock/titip-pickups")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("SALES_STAFF", "titip:create", "titip:read"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyAmbil()))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("titipPlace.type di luar LOKET|OUTLET|OTHER → 400, bukan 500")
    void titipPlaceTypeSalahDitolak400() throws Exception {
        mockMvc.perform(post("/api/stock/titips")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("SALES_STAFF", "titip:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyTitip().replace("\"OTHER\"", "\"WARUNG\"")))
                .andExpect(status().isBadRequest());
    }

    private static String bodyTitip() {
        return "{\"tripId\":\"" + UUID.randomUUID() + "\",\"sourceLocationId\":\""
                + UUID.randomUUID() + "\",\"titipPlace\":{\"name\":\"Rumah Pak Budi\","
                + "\"type\":\"OTHER\"},\"items\":[{\"packageType\":\"KARDUS\",\"productId\":\""
                + UUID.randomUUID() + "\",\"condition\":\"GOOD\",\"qty\":40}],"
                + "\"createdTz\":\"Asia/Jakarta\"}";
    }

    private static String bodyAmbil() {
        return "{\"titipId\":\"" + UUID.randomUUID() + "\",\"items\":[{\"titipItemId\":\""
                + UUID.randomUUID() + "\",\"qty\":40}],\"createdTz\":\"Asia/Jakarta\"}";
    }
}
