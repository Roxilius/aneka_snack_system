package com.anekasnack.auth.service.impl;

import com.anekasnack.auth.config.JwtProperties;
import com.anekasnack.auth.entity.User;
import com.anekasnack.auth.model.TokenResponse;
import com.anekasnack.auth.repository.UserRepository;
import com.anekasnack.auth.service.JwtService;
import com.anekasnack.auth.service.RefreshTokenService;
import com.anekasnack.auth.service.RefreshTokenStore;
import com.anekasnack.auth.service.RefreshTokenStore.RefreshTokenData;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/**
 * Refresh rotation (API_CONTRACT §2.2): consume (GETDEL) me-revoke token
 * lama secara atomik; token tak dikenal / kadaluwarsa / sudah dipakai /
 * user nonaktif → AUTH_REFRESH_INVALID.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class RefreshTokenServiceImpl implements RefreshTokenService {

    private final UserRepository userRepository;
    private final RefreshTokenStore refreshTokenStore;
    private final JwtService jwtService;
    private final JwtProperties jwtProperties;

    @Override
    @Transactional
    public TokenResponse execute(String rawRefreshToken, String ipAddress, String userAgent) {
        RefreshTokenData data = refreshTokenStore.consume(jwtService.sha256Hex(rawRefreshToken))
                .orElseThrow(() -> {
                    log.warn("Refresh token tak dikenal / sudah di-revoke");
                    return new BusinessException(ErrorCode.AUTH_REFRESH_INVALID);
                });

        User user = userRepository.findByIdWithRole(data.userId())
                .filter(User::isActive)
                .orElseThrow(() -> new BusinessException(ErrorCode.AUTH_REFRESH_INVALID));

        String accessToken = jwtService.generateAccessToken(user);
        String newRawRefreshToken = jwtService.generateOpaqueToken();
        refreshTokenStore.save(jwtService.sha256Hex(newRawRefreshToken),
                new RefreshTokenData(user.getId(), userAgent, ipAddress, Instant.now()),
                jwtProperties.refreshTtl());

        return new TokenResponse(accessToken, newRawRefreshToken,
                jwtProperties.accessTtl().toSeconds(), jwtProperties.refreshTtl().toSeconds());
    }
}
