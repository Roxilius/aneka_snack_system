package com.anekasnack.platform.exception;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.common.exception.ResourceNotFoundException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = GlobalExceptionHandlerTest.DummyController.class)
@Import({GlobalExceptionHandler.class, GlobalExceptionHandlerTest.DummyController.class})
class GlobalExceptionHandlerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void businessExceptionMemakaiStatusDariErrorCode() throws Exception {
        mockMvc.perform(post("/dummy/stock-insufficient"))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.errors.code").value("STOCK_INSUFFICIENT"))
                .andExpect(jsonPath("$.status").value(422))
                .andExpect(jsonPath("$.message").value(ErrorCode.STOCK_INSUFFICIENT.defaultMessage()))
                .andExpect(jsonPath("$.path").value("/dummy/stock-insufficient"))
                .andExpect(jsonPath("$.data").doesNotExist());
    }

    @Test
    void resourceNotFoundMenjadi404DenganPesanKontekstual() throws Exception {
        mockMvc.perform(post("/dummy/not-found"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errors.code").value("RESOURCE_NOT_FOUND"))
                .andExpect(jsonPath("$.message").value("Outlet tidak ditemukan: 42"));
    }

    @Test
    void validasiFieldMenjadi400DenganMapField() throws Exception {
        mockMvc.perform(post("/dummy/validate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.errors.fields.name").exists())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void bodyRusakMenjadi400() throws Exception {
        mockMvc.perform(post("/dummy/validate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{bukan json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.body").exists());
    }

    /** Placeholder Swagger ?sort=string adalah kesalahan klien → 400, bukan 500. */
    @Test
    void sortTidakValidMenjadi400() throws Exception {
        mockMvc.perform(post("/dummy/sort-invalid"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.sort").exists())
                .andExpect(jsonPath("$.status").value(400));
    }

    /** InvalidDataAccessApiUsage selain soal sort = bug pemrograman → tetap 500. */
    @Test
    void invalidDataAccessLainTetap500() throws Exception {
        mockMvc.perform(post("/dummy/invalid-usage-lain"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.status").value(500));
    }

    /** Fallback tidak boleh membocorkan pesan/stack trace internal ke klien. */
    @Test
    void exceptionTakTerdugaMenjadi500TanpaDetailInternal() throws Exception {
        mockMvc.perform(post("/dummy/boom"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.status").value(500))
                .andExpect(jsonPath("$.message").value(
                        org.hamcrest.Matchers.matchesPattern(
                                "Terjadi kesalahan pada server \\(errorId: [0-9a-f]{8}\\)")))
                .andExpect(jsonPath("$.message").value(
                        org.hamcrest.Matchers.not(
                                org.hamcrest.Matchers.containsString("koneksi DB rahasia"))));
    }

    record DummyRequest(@NotBlank String name) {
    }

    @RestController
    @RequestMapping("/dummy")
    static class DummyController {

        @PostMapping("/stock-insufficient")
        void stockInsufficient() {
            throw new BusinessException(ErrorCode.STOCK_INSUFFICIENT);
        }

        @PostMapping("/not-found")
        void notFound() {
            throw new ResourceNotFoundException("Outlet tidak ditemukan: 42");
        }

        @PostMapping("/validate")
        void validate(@Valid @RequestBody DummyRequest request) {
            // sengaja kosong: yang diuji adalah jalur validasi
        }

        @PostMapping("/boom")
        void boom() {
            throw new IllegalStateException("koneksi DB rahasia gagal di host internal");
        }

        @PostMapping("/sort-invalid")
        void sortInvalid() {
            throw new org.springframework.dao.InvalidDataAccessApiUsageException(
                    "Sort expression '[\"string\"]: ASC' must only contain property references");
        }

        @PostMapping("/invalid-usage-lain")
        void invalidUsageLain() {
            throw new org.springframework.dao.InvalidDataAccessApiUsageException(
                    "Parameter value did not match expected type");
        }
    }
}
