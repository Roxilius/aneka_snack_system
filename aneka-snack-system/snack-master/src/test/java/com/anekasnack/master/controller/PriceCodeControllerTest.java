package com.anekasnack.master.controller;

import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.master.model.PriceCodeItemRequest;
import com.anekasnack.master.model.PriceCodeItemResponse;
import com.anekasnack.master.model.PriceCodeRequest;
import com.anekasnack.master.model.PriceCodeResponse;
import com.anekasnack.master.service.PriceCodeService;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = PriceCodeController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class PriceCodeControllerTest extends ControllerTestSupport {

    private static final UUID PRICE_CODE_ID = UUID.randomUUID();
    private static final UUID PRODUCT_ID = UUID.randomUUID();

    @MockitoBean
    private PriceCodeService priceCodeService;

    private PriceCodeResponse sample(List<PriceCodeItemResponse> items) {
        return new PriceCodeResponse(PRICE_CODE_ID, "A", "Harga Grosir", null, true,
                items == null ? 3 : items.size(), 2, LocalDateTime.now(), items);
    }

    private PriceCodeItemResponse item(long price) {
        return new PriceCodeItemResponse(PRICE_CODE_ID, "A", "Harga Grosir",
                PRODUCT_ID, "KKL-100G", "Karak Kaliang 100g", price);
    }

    @Test
    void getTanpaTokenDitolak401() throws Exception {
        mockMvc.perform(get("/api/price-codes"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    /**
     * BERBEDA dari kategori & provinsi yang GET-nya terbuka untuk semua pemegang token:
     * harga adalah informasi komersial, dan WAREHOUSE_STAFF memegang product:read.
     */
    @Test
    void getDenganTokenTanpaPriceCodeReadDitolak403() throws Exception {
        mockMvc.perform(get("/api/price-codes")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "product:read", "product:update")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    void getDenganIzinMengembalikanAgregatDariBackend() throws Exception {
        when(priceCodeService.list(any(), any())).thenReturn(new PageResponse<>(
                List.of(sample(null)), new PageResponse.Metadata(0, 20, 1, 1, true, true, false)));

        mockMvc.perform(get("/api/price-codes")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "price_code:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].code").value("A"))
                .andExpect(jsonPath("$.data.content[0].itemCount").value(3))
                .andExpect(jsonPath("$.data.content[0].outletCount").value(2));
    }

    @Test
    void getMeneruskanParamSearch() throws Exception {
        when(priceCodeService.list(eq("grosir"), any())).thenReturn(new PageResponse<>(
                List.of(sample(null)), new PageResponse.Metadata(0, 6, 1, 1, true, true, false)));

        mockMvc.perform(get("/api/price-codes").param("search", "grosir")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "price_code:read")))
                .andExpect(status().isOk());

        verify(priceCodeService).list(eq("grosir"), any());
    }

    @Test
    void getByIdMembawaSeluruhIsinya() throws Exception {
        when(priceCodeService.get(PRICE_CODE_ID)).thenReturn(sample(List.of(item(9000L))));

        mockMvc.perform(get("/api/price-codes/{id}", PRICE_CODE_ID)
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "price_code:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[0].productSku").value("KKL-100G"))
                .andExpect(jsonPath("$.data.items[0].price").value(9000));
    }

    /** `/items` harus menang atas `/{id}`, kalau tidak ia diurai sebagai UUID dan 400. */
    @Test
    void getItemsByProductTidakTertangkapSebagaiUuid() throws Exception {
        when(priceCodeService.itemsByProduct(PRODUCT_ID)).thenReturn(List.of(item(9000L)));

        mockMvc.perform(get("/api/price-codes/items").param("productId", PRODUCT_ID.toString())
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "price_code:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].priceCodeCode").value("A"))
                .andExpect(jsonPath("$.data[0].price").value(9000));
    }

    @Test
    void postTanpaIzinDitolak403() throws Exception {
        mockMvc.perform(post("/api/price-codes")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "price_code:read"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"A\",\"name\":\"Harga Grosir\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    void postDenganIzinBerhasil201() throws Exception {
        when(priceCodeService.create(any(PriceCodeRequest.class))).thenReturn(sample(List.of()));

        mockMvc.perform(post("/api/price-codes")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "price_code:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"A\",\"name\":\"Harga Grosir\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value(201))
                .andExpect(jsonPath("$.data.code").value("A"));
    }

    @Test
    void postKodeKosongDitolak400Validasi() throws Exception {
        mockMvc.perform(post("/api/price-codes")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "price_code:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"\",\"name\":\"Harga Grosir\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.code").exists());
    }

    /**
     * `errors.code` adalah KODE ERROR, peta field ada di `errors.fields` — price code
     * punya field bernama `code`, entitas yang persis memicu bug ruang-bersama dulu.
     */
    @Test
    void kodeDuplikatDipetakan409TanpaMenimpaErrorsCode() throws Exception {
        when(priceCodeService.create(any(PriceCodeRequest.class)))
                .thenThrow(new BusinessException(ErrorCode.DUPLICATE_RESOURCE));

        mockMvc.perform(post("/api/price-codes")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "price_code:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"A\",\"name\":\"Harga Grosir\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errors.code").value("DUPLICATE_RESOURCE"));
    }

    @Test
    void putItemsDenganIzinMenggantiSeluruhIsi() throws Exception {
        when(priceCodeService.replaceItems(eq(PRICE_CODE_ID), any(PriceCodeItemRequest.class)))
                .thenReturn(sample(List.of(item(9000L))));

        mockMvc.perform(put("/api/price-codes/{id}/items", PRICE_CODE_ID)
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "price_code:update"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"productId\":\"" + PRODUCT_ID
                                + "\",\"price\":9000}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[0].price").value(9000));
    }

    /** Daftar KOSONG sah: "price code ini tidak lagi mengubah harga apa pun". */
    @Test
    void putItemsDaftarKosongDiterima() throws Exception {
        when(priceCodeService.replaceItems(eq(PRICE_CODE_ID), any(PriceCodeItemRequest.class)))
                .thenReturn(sample(List.of()));

        mockMvc.perform(put("/api/price-codes/{id}/items", PRICE_CODE_ID)
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "price_code:update"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[]}"))
                .andExpect(status().isOk());
    }

    @Test
    void putItemsHargaNegatifDitolak400() throws Exception {
        mockMvc.perform(put("/api/price-codes/{id}/items", PRICE_CODE_ID)
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "price_code:update"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"productId\":\"" + PRODUCT_ID
                                + "\",\"price\":-1}]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.code").value("VALIDATION_FAILED"));
    }

    /**
     * Penolakan hapus datang sebagai 400 VALIDATION_FAILED — bukan 409. Layar
     * membedakannya untuk menawarkan jalan keluar ("pindahkan outletnya dulu").
     */
    @Test
    void deleteYangMasihDipakaiOutletDitolak400() throws Exception {
        org.mockito.Mockito.doThrow(new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Price code masih dipakai outlet, pindahkan outletnya dulu"))
                .when(priceCodeService).delete(PRICE_CODE_ID);

        mockMvc.perform(delete("/api/price-codes/{id}", PRICE_CODE_ID)
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "price_code:delete")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.message").value(
                        "Price code masih dipakai outlet, pindahkan outletnya dulu"));
    }

    @Test
    void deleteDenganIzinBerhasil() throws Exception {
        mockMvc.perform(delete("/api/price-codes/{id}", PRICE_CODE_ID)
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("OWNER", "price_code:delete")))
                .andExpect(status().isOk());

        verify(priceCodeService).delete(PRICE_CODE_ID);
    }
}
