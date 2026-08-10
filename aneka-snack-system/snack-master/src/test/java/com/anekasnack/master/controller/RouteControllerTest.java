package com.anekasnack.master.controller;

import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.master.model.AssignRouteOutletsRequest;
import com.anekasnack.master.model.RouteRequest;
import com.anekasnack.master.model.RouteResponse;
import com.anekasnack.master.service.RouteService;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.common.web.GlobalExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = RouteController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class RouteControllerTest extends ControllerTestSupport {

    @MockitoBean
    private RouteService routeService;

    private RouteResponse sample() {
        return new RouteResponse(UUID.randomUUID(), "Rute Aceh", null, true, 1L, 2L,
                List.of(new RouteResponse.OutletOrderItem(UUID.randomUUID(),
                        "Toko Sumber Rejeki", 1)));
    }

    /** Bukti otorisasi route pakai IZIN, bukan role: route:read cukup. */
    @Test
    void getDenganIzinRouteReadBoleh() throws Exception {
        when(routeService.list(any(), any())).thenReturn(new PageResponse<>(List.of(sample()),
                new PageResponse.Metadata(0, 20, 1, 1, true, true, false)));

        mockMvc.perform(get("/api/routes")
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF", "route:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].name").value("Rute Aceh"))
                .andExpect(jsonPath("$.data.content[0].outlets[0].sequenceOrder").value(1));
    }

    /**
     * `?search` benar-benar SAMPAI ke service. Tanpa test ini, parameter yang tak
     * terdaftar di controller akan diabaikan Spring diam-diam: kotak cari di layar
     * mengetik, daftarnya tidak berubah, dan tidak ada error yang menunjuk penyebabnya.
     */
    @Test
    void getDenganSearchMeneruskanFilterKeService() throws Exception {
        when(routeService.list(eq("aceh"), any())).thenReturn(new PageResponse<>(List.of(sample()),
                new PageResponse.Metadata(0, 20, 1, 1, true, true, false)));

        mockMvc.perform(get("/api/routes").param("search", "aceh")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "route:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].name").value("Rute Aceh"));

        verify(routeService).list(eq("aceh"), any());
    }

    @Test
    void postDenganIzinRouteCreateBerhasil201() throws Exception {
        when(routeService.create(any(RouteRequest.class))).thenReturn(sample());

        mockMvc.perform(post("/api/routes")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "route:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Rute Aceh\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.name").value("Rute Aceh"));
    }

    @Test
    void postTanpaIzinRouteCreateDitolak403() throws Exception {
        mockMvc.perform(post("/api/routes")
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF", "route:read"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Rute Aceh\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    void assignOutletsDenganIzinRouteUpdateBerhasil200() throws Exception {
        UUID routeId = UUID.randomUUID();
        UUID outletId = UUID.randomUUID();
        when(routeService.assignOutlets(eq(routeId), any(AssignRouteOutletsRequest.class)))
                .thenReturn(sample());

        mockMvc.perform(post("/api/routes/{id}/outlets", routeId)
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "route:update"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outlets":[{"outletId":"%s","sequenceOrder":1}]}
                                """.formatted(outletId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.outlets[0].sequenceOrder").value(1));
    }

    /**
     * Daftar KOSONG diterima (bukan 400): endpoint ini replace-penuh, jadi
     * "keluarkan seluruh outlet dari rute ini" adalah perintah yang sah. Test ini dulu
     * menegaskan kebalikannya — itulah cacat D-4 yang kini dilunasi.
     */
    @Test
    void assignOutletsDaftarKosongMengosongkanRute200() throws Exception {
        UUID routeId = UUID.randomUUID();
        when(routeService.assignOutlets(eq(routeId), any(AssignRouteOutletsRequest.class)))
                .thenReturn(new RouteResponse(routeId, "Rute Aceh", null, true, 0L, 0L, List.of()));

        mockMvc.perform(post("/api/routes/{id}/outlets", routeId)
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "route:update"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"outlets\":[]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.outlets").isEmpty())
                .andExpect(jsonPath("$.data.outletCount").value(0));
    }

    /** Field yang HILANG tetap body salah bentuk — beda dari daftar kosong di atas. */
    @Test
    void assignOutletsTanpaFieldOutletsDitolak400() throws Exception {
        mockMvc.perform(post("/api/routes/{id}/outlets", UUID.randomUUID())
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "route:update"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.outlets").exists());
    }

    /** Sumber halaman penyusun urutan — agregatnya ikut, bukan dihitung layar. */
    @Test
    void getByIdDenganIzinRouteReadBoleh() throws Exception {
        UUID routeId = UUID.randomUUID();
        when(routeService.get(routeId)).thenReturn(sample());

        mockMvc.perform(get("/api/routes/{id}", routeId)
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF", "route:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Rute Aceh"))
                .andExpect(jsonPath("$.data.outletCount").value(1))
                .andExpect(jsonPath("$.data.tripCount").value(2));
    }

    @Test
    void deleteTanpaIzinRouteDeleteDitolak403() throws Exception {
        mockMvc.perform(delete("/api/routes/{id}", UUID.randomUUID())
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF", "route:read")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }
}
