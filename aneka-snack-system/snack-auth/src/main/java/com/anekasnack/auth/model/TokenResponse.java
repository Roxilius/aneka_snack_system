package com.anekasnack.auth.model;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Response POST /auth/refresh — refresh token rotation: token lama
 * di-revoke, token baru dikembalikan (API_CONTRACT §2.2). Endpoint ini
 * dipakai klien MOBILE; klien WEB di-refresh transparan oleh
 * SessionResolveFilter tanpa memanggil endpoint.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record TokenResponse(
        String accessToken,
        String refreshToken,
        Long accessExpiresIn,
        Long refreshExpiresIn
) {
}
