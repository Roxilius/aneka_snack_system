package com.anekasnack.master.controller;

import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.master.model.CategoryRequest;
import com.anekasnack.master.model.CategoryResponse;
import com.anekasnack.master.service.CategoryService;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.common.web.GlobalExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = CategoryController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class CategoryControllerTest extends ControllerTestSupport {

    @MockitoBean
    private CategoryService categoryService;

    private CategoryResponse sample() {
        return new CategoryResponse(UUID.randomUUID(), "Keripik", "KRP", null, LocalDateTime.now());
    }

    @Test
    void getTanpaTokenDitolak401() throws Exception {
        mockMvc.perform(get("/api/categories"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    /**
     * Sisi BACA dijaga `category:read` sejak V003 §9.11 — sebelumnya kedua endpoint GET
     * kategori tidak dijaga sama sekali, satu-satunya master data dalam keadaan itu.
     *
     * Izinnya diberikan ke KETIGA peran, jadi yang berubah bukan siapa yang boleh melihat
     * melainkan apakah haknya bisa dicabut tanpa ikut mencabut hak atas produk.
     */
    @Test
    void getDenganTokenApapunBoleh() throws Exception {
        when(categoryService.list(any(), any())).thenReturn(new PageResponse<>(List.of(sample()),
                new PageResponse.Metadata(0, 20, 1, 1, true, true, false)));

        mockMvc.perform(get("/api/categories")
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF", "category:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].name").value("Keripik"))
                .andExpect(jsonPath("$.data.metadata.totalElements").value(1));
    }

    /** Dropdown kategori mencari di server — param diteruskan apa adanya ke service. */
    @Test
    void getMeneruskanParamSearch() throws Exception {
        when(categoryService.list(eq("krip"), any())).thenReturn(new PageResponse<>(List.of(sample()),
                new PageResponse.Metadata(0, 6, 1, 1, true, true, false)));

        mockMvc.perform(get("/api/categories").param("search", "krip")
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF", "category:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].name").value("Keripik"));

        verify(categoryService).list(eq("krip"), any());
    }

    /** Melabeli filter kategori: URL hanya menyimpan id, layar butuh namanya. */
    @Test
    void getByIdMengembalikanSatuKategori() throws Exception {
        CategoryResponse keripik = sample();
        when(categoryService.get(keripik.id())).thenReturn(keripik);

        mockMvc.perform(get("/api/categories/{id}", keripik.id())
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF", "category:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Keripik"));
    }

    @Test
    void postTanpaIzinProductCreateDitolak403() throws Exception {
        mockMvc.perform(post("/api/categories")
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF", "product:read"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Keripik\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    void postDenganIzinBerhasil201() throws Exception {
        when(categoryService.create(any(CategoryRequest.class))).thenReturn(sample());

        mockMvc.perform(post("/api/categories")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "category:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Keripik\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.status").value(201))
                .andExpect(jsonPath("$.data.name").value("Keripik"));
    }

    @Test
    void postNamaKosongDitolak400Validasi() throws Exception {
        mockMvc.perform(post("/api/categories")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "category:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.name").exists());
    }

    /** Duplikat dari service dipetakan handler ke 409 DUPLICATE_RESOURCE. */
    @Test
    void postNamaDuplikatDipetakan409() throws Exception {
        when(categoryService.create(any(CategoryRequest.class)))
                .thenThrow(new BusinessException(ErrorCode.DUPLICATE_RESOURCE));

        mockMvc.perform(post("/api/categories")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "category:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Keripik\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errors.code").value("DUPLICATE_RESOURCE"));
    }
}
