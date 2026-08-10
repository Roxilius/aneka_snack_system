package com.anekasnack.common.exception;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ExceptionsTest {

    @Test
    void businessExceptionTanpaPesanMemakaiDefaultMessageKode() {
        var ex = new BusinessException(CommonErrorCode.PERMISSION_DENIED);

        assertThat(ex.getCode()).isEqualTo(CommonErrorCode.PERMISSION_DENIED);
        assertThat(ex.getMessage()).isEqualTo(CommonErrorCode.PERMISSION_DENIED.defaultMessage());
    }

    @Test
    void businessExceptionDenganPesanOverrideMempertahankanKode() {
        var ex = new BusinessException(CommonErrorCode.RESOURCE_NOT_FOUND, "User 42 tidak ada");

        assertThat(ex.getCode()).isEqualTo(CommonErrorCode.RESOURCE_NOT_FOUND);
        assertThat(ex.getMessage()).isEqualTo("User 42 tidak ada");
    }

    @Test
    void resourceNotFoundSelaluBerkode404() {
        var ex = new ResourceNotFoundException("hilang");

        assertThat(ex.getCode()).isEqualTo(CommonErrorCode.RESOURCE_NOT_FOUND);
        assertThat(ex.getCode().httpStatus()).isEqualTo(404);
        assertThat(ex.getMessage()).isEqualTo("hilang");
    }

    @Test
    void commonErrorCodeMengeksposNamaUntukErrorsCode() {
        assertThat(CommonErrorCode.IDEMPOTENCY_BODY_MISMATCH.name()).isEqualTo("IDEMPOTENCY_BODY_MISMATCH");
        assertThat(CommonErrorCode.IDEMPOTENCY_BODY_MISMATCH.httpStatus()).isEqualTo(409);
    }
}
