package com.anekasnack.trip.controller;

import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.trip.entity.ExpenseCategory;
import com.anekasnack.trip.model.ExpenseListSummary;
import com.anekasnack.trip.service.TripExpenseService;
import com.anekasnack.trip.service.TripExpenseService.ExpenseListPage;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Biaya trip (§12). */
@WebMvcTest(controllers = TripExpenseController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class TripExpenseControllerTest extends ControllerTestSupport {

    @MockitoBean
    private TripExpenseService tripExpenseService;

    @Test
    void tanpaTokenDitolak401() throws Exception {
        mockMvc.perform(get("/api/expenses"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("tanpa expense:create ditolak 403")
    void tanpaIzinDitolak403() throws Exception {
        mockMvc.perform(post("/api/expenses")
                        .header("Authorization", "Bearer " + tokenDenganIzin("WAREHOUSE_STAFF"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyBiaya()))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("amount nol/negatif ditolak 400 — biaya harus punya nilai")
    void amountHarusPositif() throws Exception {
        mockMvc.perform(post("/api/expenses")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("SALES_STAFF", "expense:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyBiaya().replace("250000", "0")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.amount").exists());
    }

    @Test
    @DisplayName("daftar membawa summary.byCategory berdampingan dengan content")
    void daftarMembawaRekapKategori() throws Exception {
        when(tripExpenseService.list(any(), any(), any(), any(), any())).thenReturn(
                new ExpenseListPage(
                        new PageResponse<>(List.of(),
                                new PageResponse.Metadata(0, 20, 0, 0, true, true, true)),
                        new ExpenseListSummary(1_200_000L,
                                Map.of(ExpenseCategory.FUEL, 800_000L,
                                        ExpenseCategory.FOOD, 400_000L))));

        mockMvc.perform(get("/api/expenses?tripId=" + UUID.randomUUID())
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "expense:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.summary.totalAmount").value(1_200_000))
                .andExpect(jsonPath("$.data.summary.byCategory.FUEL").value(800_000));
    }

    /**
     * Sisi BACA punya izinnya sendiri (V003 §9.11): yang MENCATAT biaya adalah sales di
     * lapangan, yang MEMBACA rekapnya adalah owner di layar detail trip. Selama keduanya
     * satu izin, hak membaca kebetulan berasal dari hak mencatat dan tak bisa dipisah.
     */
    @Test
    @DisplayName("expense:create TIDAK memberi hak membaca daftar biaya")
    void expenseCreateTidakMemberiHakBaca() throws Exception {
        mockMvc.perform(get("/api/expenses")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("SALES_STAFF", "expense:create")))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("category bukan anggota enum → 400 bernama field, bukan 500")
    void categorySalahBentukDitolak400() throws Exception {
        mockMvc.perform(get("/api/expenses?category=BENSIN")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "expense:read")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.category").exists());
    }

    private static String bodyBiaya() {
        return "{\"tripId\":\"" + UUID.randomUUID() + "\",\"category\":\"FUEL\","
                + "\"amount\":250000,\"createdTz\":\"Asia/Jakarta\"}";
    }
}
