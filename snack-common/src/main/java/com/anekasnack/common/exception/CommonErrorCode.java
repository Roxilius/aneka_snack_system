package com.anekasnack.common.exception;

/**
 * Kode generik yang dibutuhkan infrastruktur common sendiri
 * ({@code GlobalExceptionHandler}, {@link ResourceNotFoundException},
 * {@code IdempotencyFilter}) — SATU-satunya sumber untuk kode-kode ini
 * (enum project TIDAK menduplikasinya sejak 18 Jul 2026). Kode bisnis
 * project didefinisikan di enum project masing-masing (lihat
 * {@link ErrorCode}).
 */
public enum CommonErrorCode implements ErrorCode {

    PERMISSION_DENIED(403, "Anda tidak punya akses ke resource ini"),
    RESOURCE_NOT_FOUND(404, "Data tidak ditemukan"),

    // --- Idempotency (dipakai IdempotencyFilter) -----------------------
    IDEMPOTENCY_KEY_MISSING(400, "Header X-Idempotency-Key wajib untuk mutating request"),
    IDEMPOTENCY_KEY_INVALID(400, "Format idempotency key bukan UUID v4"),
    IDEMPOTENCY_BODY_MISMATCH(409, "Idempotency key sudah dipakai dengan request body berbeda");

    private final int httpStatus;
    private final String defaultMessage;

    CommonErrorCode(int httpStatus, String defaultMessage) {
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
