package com.anekasnack.master.controller;

import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.master.model.ProvinceResponse;
import com.anekasnack.master.service.ProvinceService;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.common.web.GlobalExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = ProvinceController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class ProvinceControllerTest extends ControllerTestSupport {

    @MockitoBean
    private ProvinceService provinceService;

    private ProvinceResponse aceh() {
        return new ProvinceResponse(UUID.randomUUID(), "11", "Aceh");
    }

    @Test
    void getTanpaTokenDitolak401() throws Exception {
        mockMvc.perform(get("/api/provinces"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    /**
     * Dijaga isAuthenticated(), BUKAN outlet:read — daftar provinsi tidak mengungkap
     * apa pun tentang outlet, jadi peran tanpa izin outlet pun boleh membacanya.
     */
    @Test
    void getDenganTokenTanpaIzinOutletTetapBoleh() throws Exception {
        when(provinceService.list(any(), any())).thenReturn(new PageResponse<>(List.of(aceh()),
                new PageResponse.Metadata(0, 6, 38, 7, true, false, false)));

        mockMvc.perform(get("/api/provinces")
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].name").value("Aceh"))
                .andExpect(jsonPath("$.data.content[0].code").value("11"))
                .andExpect(jsonPath("$.data.metadata.totalElements").value(38));
    }

    /** Dropdown mencari di server: 6 baris terlihat, sisanya lewat ?search. */
    @Test
    void getMeneruskanParamSearch() throws Exception {
        when(provinceService.list(eq("sum"), any())).thenReturn(new PageResponse<>(List.of(aceh()),
                new PageResponse.Metadata(0, 6, 3, 1, true, true, false)));

        mockMvc.perform(get("/api/provinces").param("search", "sum")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER")))
                .andExpect(status().isOk());

        verify(provinceService).list(eq("sum"), any());
    }

    @Test
    void getByIdMengembalikanSatuProvinsi() throws Exception {
        ProvinceResponse aceh = aceh();
        when(provinceService.get(aceh.id())).thenReturn(aceh);

        mockMvc.perform(get("/api/provinces/{id}", aceh.id())
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Aceh"));
    }

    @Test
    void getByIdTakDikenalDipetakan404() throws Exception {
        UUID hilang = UUID.randomUUID();
        when(provinceService.get(hilang)).thenThrow(new ResourceNotFoundException("Provinsi tidak ditemukan"));

        mockMvc.perform(get("/api/provinces/{id}", hilang)
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errors.code").value("RESOURCE_NOT_FOUND"));
    }
}
