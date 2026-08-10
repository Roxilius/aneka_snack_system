package com.anekasnack.common.exception;

/**
 * Pelanggaran aturan bisnis dengan {@link ErrorCode} — satu-satunya exception
 * yang perlu dilempar modul domain agar dipetakan ke envelope ApiResponse
 * ber-{@code errors.code} oleh {@code GlobalExceptionHandler}.
 *
 * <p>Status HTTP dibawa oleh {@code code.httpStatus()}, sehingga handler
 * tidak perlu tahu kode apa pun secara spesifik — kode konkret milik project
 * (enum yang meng-implements {@link ErrorCode}).</p>
 */
public class BusinessException extends RuntimeException {

    private final ErrorCode code;

    public BusinessException(ErrorCode code) {
        super(code.defaultMessage());
        this.code = code;
    }

    /** Pesan override untuk konteks spesifik (mis. menyebut ID yang dicari). */
    public BusinessException(ErrorCode code, String message) {
        super(message);
        this.code = code;
    }

    public ErrorCode getCode() {
        return code;
    }
}
