package com.anekasnack.auth.service.impl;

import com.anekasnack.auth.config.JwtProperties;
import com.anekasnack.auth.entity.Role;
import com.anekasnack.auth.entity.User;
import com.anekasnack.auth.model.TokenResponse;
import com.anekasnack.auth.repository.UserRepository;
import com.anekasnack.auth.service.JwtService;
import com.anekasnack.auth.service.RefreshTokenStore;
import com.anekasnack.auth.service.RefreshTokenStore.RefreshTokenData;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RefreshTokenServiceTest {

    private static final Duration REFRESH_TTL = Duration.ofDays(30);

    @Mock
    private UserRepository userRepository;
    @Mock
    private RefreshTokenStore refreshTokenStore;
    @Mock
    private JwtService jwtService;

    private RefreshTokenServiceImpl refreshTokenService;
    private User user;

    @BeforeEach
    void setUp() {
        refreshTokenService = new RefreshTokenServiceImpl(userRepository, refreshTokenStore,
                jwtService, new JwtProperties("secret", Duration.ofHours(1), REFRESH_TTL));

        Role role = new Role();
        role.setId(UUID.randomUUID());
        role.setName("OWNER");
        user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail("owner@anekasnack.com");
        user.setRole(role);
        user.setActive(true);
    }

    @Test
    void refreshSuksesMerotasiToken() {
        when(jwtService.sha256Hex("raw-lama")).thenReturn("hash-lama");
        when(refreshTokenStore.consume("hash-lama"))
                .thenReturn(Optional.of(new RefreshTokenData(user.getId(), "JUnit", "127.0.0.1", Instant.now())));
        when(userRepository.findByIdWithRole(user.getId())).thenReturn(Optional.of(user));
        when(jwtService.generateAccessToken(user)).thenReturn("access-baru");
        when(jwtService.generateOpaqueToken()).thenReturn("raw-baru");
        when(jwtService.sha256Hex("raw-baru")).thenReturn("hash-baru");

        TokenResponse response = refreshTokenService.execute("raw-lama", "127.0.0.1", "JUnit");

        assertThat(response.accessToken()).isEqualTo("access-baru");
        assertThat(response.refreshToken()).isEqualTo("raw-baru");
        assertThat(response.accessExpiresIn()).isEqualTo(3600);
        verify(refreshTokenStore).consume("hash-lama"); // revoke atomik (GETDEL)
        verify(refreshTokenStore).save(eq("hash-baru"), any(), eq(REFRESH_TTL));
    }

    @Test
    void refreshTokenTakDikenalDitolakRefreshInvalid() {
        when(jwtService.sha256Hex("raw-asing")).thenReturn("hash-asing");
        when(refreshTokenStore.consume("hash-asing")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> refreshTokenService.execute("raw-asing", null, null))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.AUTH_REFRESH_INVALID));
    }

    @Test
    void refreshUserNonaktifDitolakRefreshInvalid() {
        user.setActive(false);
        when(jwtService.sha256Hex("raw-lama")).thenReturn("hash-lama");
        when(refreshTokenStore.consume("hash-lama"))
                .thenReturn(Optional.of(new RefreshTokenData(user.getId(), null, null, Instant.now())));
        when(userRepository.findByIdWithRole(user.getId())).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> refreshTokenService.execute("raw-lama", null, null))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.AUTH_REFRESH_INVALID));
        verify(refreshTokenStore, never()).save(anyString(), any(), any());
    }
}
