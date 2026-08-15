package com.anekasnack.trip.controller;

import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.anekasnack.trip.service.CargoService;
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
 * Cargo (§6.2) — tiga izin untuk tiga pelaku. Yang diuji di sini justru PEMISAHANNYA:
 * gudang mengirim, sales mengambil, dan tidak satu pun boleh melakukan keduanya hanya
 * karena memegang salah satunya.
 */
@WebMvcTest(controllers = CargoController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class CargoControllerTest extends ControllerTestSupport {

    @MockitoBean
    private CargoService cargoService;

    @Test
    void tanpaTokenDitolak401() throws Exception {
        mockMvc.perform(get("/api/cargo/shipments"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("sales ber-cargo:pickup TIDAK boleh menerbitkan kiriman")
    void salesTidakBolehMengirim() throws Exception {
        mockMvc.perform(post("/api/cargo/shipments")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("SALES_STAFF", "cargo:pickup", "cargo:read"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyKirim()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    @DisplayName("gudang ber-cargo:create TIDAK boleh mengambil di loket")
    void gudangTidakBolehMengambil() throws Exception {
        mockMvc.perform(post("/api/cargo/shipments/" + UUID.randomUUID() + "/pickup")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "cargo:create", "cargo:read"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyAmbil()))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("cargo:read saja tidak cukup untuk menulis apa pun")
    void cargoReadTidakMemberiHakTulis() throws Exception {
        mockMvc.perform(post("/api/cargo/shipments")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "cargo:read"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyKirim()))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("status bukan anggota enum → 400 bernama field, bukan 500")
    void statusSalahBentukDitolak400() throws Exception {
        mockMvc.perform(get("/api/cargo/shipments?status=TIBA")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "cargo:read")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.status").exists());
    }

    private static String bodyKirim() {
        return "{\"tripId\":\"" + UUID.randomUUID() + "\",\"sourceLocationId\":\""
                + UUID.randomUUID() + "\",\"expedition\":\"Indah Cargo\",\"destinationCity\":"
                + "\"Sidempuan\",\"items\":[{\"packageType\":\"KARDUS\",\"productId\":\""
                + UUID.randomUUID() + "\",\"qty\":50,\"condition\":\"GOOD\"}],"
                + "\"createdTz\":\"Asia/Jakarta\"}";
    }

    private static String bodyAmbil() {
        return "{\"receivedItems\":[{\"productId\":\"" + UUID.randomUUID()
                + "\",\"qty\":50,\"condition\":\"GOOD\"}],\"createdTz\":\"Asia/Jakarta\"}";
    }
}
