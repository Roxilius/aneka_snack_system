package com.anekasnack.auth.service.impl;

import com.anekasnack.auth.service.RefreshTokenStore;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.UUID;

import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class LogoutServiceTest {

    @Mock
    private RefreshTokenStore refreshTokenStore;

    @InjectMocks
    private LogoutServiceImpl logoutService;

    @Test
    void logoutMerevokeSemuaRefreshTokenUser() {
        UUID userId = UUID.randomUUID();

        logoutService.execute(userId);

        verify(refreshTokenStore).revokeAll(userId);
    }
}
