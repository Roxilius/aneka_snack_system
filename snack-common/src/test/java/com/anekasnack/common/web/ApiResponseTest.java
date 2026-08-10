package com.anekasnack.common.web;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ApiResponseTest {

    @Test
    void okMembungkusDataDenganStatus200() {
        var res = ApiResponse.ok("payload", "Sukses", "/api/x");

        assertThat(res.success()).isTrue();
        assertThat(res.data()).isEqualTo("payload");
        assertThat(res.status()).isEqualTo(200);
        assertThat(res.errors()).isNull();
        assertThat(res.path()).isEqualTo("/api/x");
    }

    @Test
    void createdBerstatus201() {
        assertThat(ApiResponse.created("x", "Dibuat", "/api/x").status()).isEqualTo(201);
    }

    @Test
    void errorTanpaDataDenganStatusKustom() {
        var res = ApiResponse.error("gagal", 503, "/api/x");

        assertThat(res.success()).isFalse();
        assertThat(res.data()).isNull();
        assertThat(res.status()).isEqualTo(503);
    }

    /**
     * Peta field DISARANGKAN di {@code fields}, dan {@code errors.code} selalu berisi
     * kode error — dulu keduanya berbagi ruang, sehingga field bernama {@code code}
     * (mis. kode outlet) menyamar sebagai kode error di mata klien.
     */
    @Test
    void validationErrorMenyarangkanFieldDiBawahFieldsDanStatus400() {
        var res = ApiResponse.validationError(java.util.Map.of("name", "wajib"), "/api/x");

        assertThat(res.success()).isFalse();
        assertThat(res.status()).isEqualTo(400);
        assertThat(res.message()).isEqualTo("Validation failed");
        assertThat(res.errors()).isEqualTo(java.util.Map.of(
                "code", "VALIDATION_FAILED",
                "fields", java.util.Map.of("name", "wajib")));
    }

    /** Field bernama `code` tidak lagi bertabrakan dengan kode error. */
    @Test
    void validationErrorFieldBernamaCodeTidakMenimpaKodeError() {
        var res = ApiResponse.validationError(
                java.util.Map.of("code", "maksimal 20 karakter"), "/api/outlets");

        assertThat(res.errors()).isEqualTo(java.util.Map.of(
                "code", "VALIDATION_FAILED",
                "fields", java.util.Map.of("code", "maksimal 20 karakter")));
    }
}
