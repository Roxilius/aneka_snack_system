package com.anekasnack.auth.model;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Response POST /auth/login: pasangan token + profil user (API_CONTRACT §2.1).
 * NON_NULL: untuk login WEB field token di-null-kan ({@link #stripTokens()})
 * sehingga hilang total dari JSON — JWT tidak pernah sampai ke browser.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record LoginResponse(
        String accessToken,
        String refreshToken,
        Long accessExpiresIn,
        Long refreshExpiresIn,
        UserResponse user
) {

    /** Salinan tanpa token — dipakai alur web opaque session. */
    public LoginResponse stripTokens() {
        return new LoginResponse(null, null, null, null, user);
    }
}
