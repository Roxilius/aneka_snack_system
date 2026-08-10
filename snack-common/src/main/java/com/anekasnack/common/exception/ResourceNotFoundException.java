package com.anekasnack.common.exception;

/**
 * Data tidak ditemukan → 404 {@code RESOURCE_NOT_FOUND}.
 * Subclass tipis karena kasus ini muncul di hampir setiap use case
 * ({@code orElseThrow}), sehingga menulis {@code ErrorCode} berulang kali
 * hanya menambah kebisingan.
 */
public class ResourceNotFoundException extends BusinessException {

    public ResourceNotFoundException(String message) {
        super(CommonErrorCode.RESOURCE_NOT_FOUND, message);
    }
}
