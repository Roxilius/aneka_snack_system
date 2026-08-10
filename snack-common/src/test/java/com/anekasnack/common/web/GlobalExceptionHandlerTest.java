package com.anekasnack.common.web;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ErrorCode;
import com.anekasnack.common.exception.ResourceNotFoundException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Menguji handler generik langsung (standalone MockMvc) — tanpa modul project.
 * BusinessException memakai {@link TestErrorCode} lokal untuk membuktikan
 * kontrak {@link ErrorCode} (kode konkret milik pemakai) benar-benar dipetakan
 * ke status & {@code errors.code}.
 */
class GlobalExceptionHandlerTest {

    private final MockMvc mockMvc = MockMvcBuilders
            .standaloneSetup(new DummyController())
            .setControllerAdvice(new GlobalExceptionHandler())
            .build();

    @Test
    void businessExceptionMemakaiStatusDanKodeDariErrorCode() throws Exception {
        mockMvc.perform(post("/dummy/business"))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.errors.code").value("BUSINESS_RULE"))
                .andExpect(jsonPath("$.status").value(422))
                .andExpect(jsonPath("$.message").value("Aturan bisnis dilanggar"))
                .andExpect(jsonPath("$.path").value("/dummy/business"))
                .andExpect(jsonPath("$.data").doesNotExist());
    }

    @Test
    void resourceNotFoundMenjadi404DenganPesanKontekstual() throws Exception {
        mockMvc.perform(post("/dummy/not-found"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errors.code").value("RESOURCE_NOT_FOUND"))
                .andExpect(jsonPath("$.message").value("Item tidak ditemukan: 42"));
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

    /** InvalidDataAccessApiUsage soal sort = kesalahan klien → 400. */
    @Test
    void sortTidakValidMenjadi400() throws Exception {
        mockMvc.perform(post("/dummy/sort-invalid"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.sort").exists());
    }

    /** InvalidDataAccessApiUsage selain sort = bug → tetap 500. */
    @Test
    void invalidDataAccessLainTetap500() throws Exception {
        mockMvc.perform(post("/dummy/invalid-usage-lain"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.status").value(500));
    }

    /**
     * Query param WAJIB yang tidak dikirim = kesalahan klien → 400, dan namanya masuk
     * ke {@code errors.fields} supaya form bisa menempelkannya ke isian yang tepat.
     *
     * <p>Sebelumnya jatuh ke handler {@code Exception} dan keluar sebagai 500 tanpa
     * menyebut parameter mana — klien hanya melihat "kesalahan server" untuk sesuatu
     * yang sepenuhnya bisa ia perbaiki sendiri.</p>
     */
    @Test
    void paramWajibHilangMenjadi400DenganNamaParamnya() throws Exception {
        mockMvc.perform(get("/dummy/butuh-param"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errors.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.errors.fields.outletId").exists());
    }

    /**
     * Nilai param yang tidak bisa dikonversi (mis. {@code ?outletId=bukan-uuid}) —
     * gejala dan sebabnya sama persis dengan param hilang: kesalahan klien yang dulu
     * keluar sebagai 500. Berlaku juga untuk path variable ber-tipe.
     */
    @Test
    void paramSalahTipeMenjadi400DenganNamaParamnya() throws Exception {
        mockMvc.perform(get("/dummy/butuh-param").param("outletId", "bukan-uuid"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.errors.fields.outletId").exists());
    }

    /** Param OPSIONAL yang absen bukan kesalahan — jangan ikut tersapu jadi 400. */
    @Test
    void paramOpsionalYangAbsenTetapLolos() throws Exception {
        mockMvc.perform(get("/dummy/param-opsional"))
                .andExpect(status().isOk());
    }

    @Test
    void exceptionTakTerdugaMenjadi500TanpaDetailInternal() throws Exception {
        mockMvc.perform(post("/dummy/boom"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value(
                        org.hamcrest.Matchers.matchesPattern(
                                "Terjadi kesalahan pada server \\(errorId: [0-9a-f]{8}\\)")))
                .andExpect(jsonPath("$.message").value(
                        org.hamcrest.Matchers.not(
                                org.hamcrest.Matchers.containsString("rahasia internal"))));
    }

    /** Katalog kode milik pemakai library — implementasi kontrak ErrorCode. */
    enum TestErrorCode implements ErrorCode {
        BUSINESS_RULE(422, "Aturan bisnis dilanggar");

        private final int httpStatus;
        private final String defaultMessage;

        TestErrorCode(int httpStatus, String defaultMessage) {
            this.httpStatus = httpStatus;
            this.defaultMessage = defaultMessage;
        }

        @Override
        public int httpStatus() {
            return httpStatus;
        }

        @Override
        public String defaultMessage() {
            return defaultMessage;
        }
    }

    record DummyRequest(@NotBlank String name) {
    }

    @RestController
    @RequestMapping("/dummy")
    static class DummyController {

        @PostMapping("/business")
        void business() {
            throw new BusinessException(TestErrorCode.BUSINESS_RULE);
        }

        @PostMapping("/not-found")
        void notFound() {
            throw new ResourceNotFoundException("Item tidak ditemukan: 42");
        }

        @PostMapping("/validate")
        void validate(@Valid @RequestBody DummyRequest request) {
            // sengaja kosong: yang diuji jalur validasi
        }

        /**
         * Meniru `GET /api/invoices?outletId=` — param wajib DAN ber-tipe.
         *
         * <p>Nama parameter ditulis EKSPLISIT: modul ini dikompilasi tanpa
         * {@code -parameters} (berbeda dari app pemakainya yang mewarisi flag itu dari
         * parent Boot), sehingga tanpa nama eksplisit Spring gagal mengikat argumennya
         * dan yang teruji jadi kegagalan harness, bukan perilaku handler.</p>
         */
        @GetMapping("/butuh-param")
        void butuhParam(@RequestParam("outletId") UUID outletId) {
            // sengaja kosong: yang diuji jalur binding parameter
        }

        @GetMapping("/param-opsional")
        void paramOpsional(@RequestParam(name = "outletId", required = false) UUID outletId) {
            // sengaja kosong: absennya param opsional BUKAN kesalahan
        }

        @PostMapping("/boom")
        void boom() {
            throw new IllegalStateException("rahasia internal bocor");
        }

        @PostMapping("/sort-invalid")
        void sortInvalid() {
            throw new org.springframework.dao.InvalidDataAccessApiUsageException(
                    "Sort expression '[\"x\"]: ASC' must only contain property references");
        }

        @PostMapping("/invalid-usage-lain")
        void invalidUsageLain() {
            throw new org.springframework.dao.InvalidDataAccessApiUsageException(
                    "Parameter value did not match expected type");
        }
    }
}
