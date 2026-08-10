package com.anekasnack.auth.service.impl;

import com.anekasnack.auth.config.JwtProperties;
import com.anekasnack.auth.entity.User;
import com.anekasnack.auth.model.LoginRequest;
import com.anekasnack.auth.model.LoginResponse;
import com.anekasnack.auth.repository.UserRepository;
import com.anekasnack.auth.service.JwtService;
import com.anekasnack.auth.service.LoginService;
import com.anekasnack.auth.service.RefreshTokenStore;
import com.anekasnack.auth.service.RefreshTokenStore.RefreshTokenData;
import com.anekasnack.auth.service.UserResponseAssembler;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;

/**
 * Login (API_CONTRACT §2.1). Email tak dikenal, password salah,
 * is_active=false, dan soft-deleted (tersaring @SQLRestriction) semuanya
 * memberi pesan seragam AUTH_INVALID_CREDENTIALS agar tidak membocorkan
 * keberadaan akun.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LoginServiceImpl implements LoginService {

    private final UserRepository userRepository;
    private final UserResponseAssembler userResponseAssembler;
    private final RefreshTokenStore refreshTokenStore;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;
    private final JwtProperties jwtProperties;

    @Override
    @Transactional
    public LoginResponse execute(LoginRequest request, String ipAddress, String userAgent) {
        User user = userRepository.findByEmailWithRole(request.email())
                .filter(User::isActive)
                .filter(u -> passwordEncoder.matches(request.password(), u.getPasswordHash()))
                .orElseThrow(() -> {
                    log.warn("Login gagal untuk email: {}", request.email());
                    return new BusinessException(ErrorCode.AUTH_INVALID_CREDENTIALS);
                });

        user.setLastLoginAt(LocalDateTime.now()); // entity managed → auto-flush saat commit
        log.info("Login sukses: {} (role {}, platform {})",
                user.getEmail(), user.getRole().getName(), request.platform());

        String accessToken = jwtService.generateAccessToken(user);
        String rawRefreshToken = jwtService.generateOpaqueToken();
        refreshTokenStore.save(jwtService.sha256Hex(rawRefreshToken),
                new RefreshTokenData(user.getId(), userAgent, ipAddress, Instant.now()),
                jwtProperties.refreshTtl());

        return new LoginResponse(accessToken, rawRefreshToken,
                jwtProperties.accessTtl().toSeconds(), jwtProperties.refreshTtl().toSeconds(),
                userResponseAssembler.toResponse(user));
    }
}
