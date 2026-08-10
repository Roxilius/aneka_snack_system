package com.anekasnack.auth.service;

import com.anekasnack.auth.model.TokenResponse;

/**
 * Use case refresh rotation (API_CONTRACT §2.2). Dipakai endpoint
 * /api/auth/refresh (mobile) dan SessionResolveFilter (transparent
 * refresh sesi web).
 */
public interface RefreshTokenService {

    TokenResponse execute(String rawRefreshToken, String ipAddress, String userAgent);
}
