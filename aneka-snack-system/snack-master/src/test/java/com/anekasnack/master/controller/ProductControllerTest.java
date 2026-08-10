package com.anekasnack.master.controller;

import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.master.model.ProductRequest;
import com.anekasnack.master.model.ProductResponse;
import com.anekasnack.master.service.ProductService;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = ProductController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class ProductControllerTest extends ControllerTestSupport {

    @MockitoBean
    private ProductService productService;

    private ProductResponse sample() {
        return new ProductResponse(UUID.randomUUID(), "KSB-100G",
                "Keripik Sanjai Balado 100g", UUID.randomUUID(), "Keripik",
                12000L, "pcs", 50, true, null);
    }

    /** Filter list diteruskan apa adanya ke service. */
    @Test
    void getMeneruskanFilterKeService() throws Exception {
        UUID categoryId = UUID.randomUUID();
        when(productService.list(eq(categoryId), eq("sanjai"), eq(true), any()))
                .thenReturn(new PageResponse<>(List.of(sample()),
                        new PageResponse.Metadata(0, 20, 1, 1, true, true, false)));

        mockMvc.perform(get("/api/products")
                        .param("categoryId", categoryId.toString())
                        .param("search", "sanjai")
                        .param("isActive", "true")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "product:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].sku").value("KSB-100G"))
                .andExpect(jsonPath("$.data.content[0].categoryName").value("Keripik"));

        verify(productService).list(eq(categoryId), eq("sanjai"), eq(true), any());
    }

    @Test
    void postDenganIzinBerhasil201() throws Exception {
        when(productService.create(any(ProductRequest.class))).thenReturn(sample());

        mockMvc.perform(post("/api/products")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "product:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"sku":"KSB-100G","name":"Keripik Sanjai Balado 100g",
                                 "categoryId":"%s","basePrice":12000}
                                """.formatted(UUID.randomUUID())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.basePrice").value(12000));
    }

    @Test
    void postBasePriceNegatifDitolak400() throws Exception {
        mockMvc.perform(post("/api/products")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "product:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"sku":"KSB-100G","name":"Keripik",
                                 "categoryId":"%s","basePrice":-1}
                                """.formatted(UUID.randomUUID())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.basePrice").exists());
    }

    /** Detail mengirim description — daftar tidak, dan itulah alasan endpoint ini ada. */
    @Test
    void getByIdMengirimDescription() throws Exception {
        UUID id = UUID.randomUUID();
        when(productService.get(id)).thenReturn(new ProductResponse(id, "KKL-200G",
                "Karak Kaliang 200g", UUID.randomUUID(), "Kerupuk", 15000L, "pcs", 30, true,
                "Varian kemasan besar"));

        mockMvc.perform(get("/api/products/{id}", id)
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "product:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.sku").value("KKL-200G"))
                .andExpect(jsonPath("$.data.description").value("Varian kemasan besar"));
    }

    /** SKU boleh kosong pada POST — backend yang menomori (§4.4 mode otomatis). */
    @Test
    void postTanpaSkuDiterima201() throws Exception {
        when(productService.create(any(ProductRequest.class))).thenReturn(sample());

        mockMvc.perform(post("/api/products")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "product:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Keripik Sanjai Balado 100g",
                                 "categoryId":"%s","basePrice":12000,"unit":"pcs"}
                                """.formatted(UUID.randomUUID())))
                .andExpect(status().isCreated());
    }

    /** Batas panjang mengikuti DDL — dulu lolos DTO lalu meledak 500 di lapisan DB. */
    @Test
    void postSkuKepanjanganDitolak400() throws Exception {
        mockMvc.perform(post("/api/products")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "product:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"sku":"%s","name":"Keripik",
                                 "categoryId":"%s","basePrice":12000}
                                """.formatted("X".repeat(51), UUID.randomUUID())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.sku").exists());
    }

    @Test
    void patchStatusMenonaktifkanProduk() throws Exception {
        UUID id = UUID.randomUUID();
        when(productService.updateStatus(id, false)).thenReturn(new ProductResponse(id, "KSB-100G",
                "Keripik Sanjai Balado 100g", UUID.randomUUID(), "Keripik", 12000L, "pcs", 50,
                false, null));

        mockMvc.perform(patch("/api/products/{id}/status", id)
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "product:update"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"isActive\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.isActive").value(false));

        verify(productService).updateStatus(id, false);
    }

    @Test
    void patchStatusTanpaIzinDitolak403() throws Exception {
        mockMvc.perform(patch("/api/products/{id}/status", UUID.randomUUID())
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF", "product:read"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"isActive\":false}"))
                .andExpect(status().isForbidden());
    }

    /** isActive wajib ada — body kosong bukan berarti "nonaktifkan". */
    @Test
    void patchStatusTanpaIsActiveDitolak400() throws Exception {
        mockMvc.perform(patch("/api/products/{id}/status", UUID.randomUUID())
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "product:update"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest());
    }

    /** product:delete hanya OWNER (warehouse dikecualikan di seed). */
    @Test
    void deleteTanpaIzinDitolak403() throws Exception {
        mockMvc.perform(delete("/api/products/{id}", UUID.randomUUID())
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "product:read", "product:update")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }
}
