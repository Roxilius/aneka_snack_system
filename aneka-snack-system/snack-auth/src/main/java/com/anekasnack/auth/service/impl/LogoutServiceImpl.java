package com.anekasnack.auth.service.impl;

import com.anekasnack.auth.service.LogoutService;
import com.anekasnack.auth.service.RefreshTokenStore;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.UUID;

/** Logout (API_CONTRACT §2.4): revoke SEMUA refresh token milik user. */
@Slf4j
@Service
@RequiredArgsConstructor
public class LogoutServiceImpl implements LogoutService {

    private final RefreshTokenStore refreshTokenStore;

    @Override
    public void execute(UUID userId) {
        refreshTokenStore.revokeAll(userId);
        log.info("Logout: semua refresh token user {} di-revoke", userId);
    }
}
