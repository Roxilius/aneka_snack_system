package com.anekasnack.auth.service.impl;

import com.anekasnack.auth.config.JwtProperties;
import com.anekasnack.auth.entity.Role;
import com.anekasnack.auth.entity.User;
import com.anekasnack.auth.model.LoginRequest;
import com.anekasnack.auth.model.LoginRequest.Platform;
import com.anekasnack.auth.model.LoginResponse;
import com.anekasnack.auth.repository.UserRepository;
import com.anekasnack.auth.service.JwtService;
import com.anekasnack.auth.service.RefreshTokenStore;
import com.anekasnack.auth.service.RefreshTokenStore.RefreshTokenData;
import com.anekasnack.auth.service.UserResponseAssembler;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.time.Duration;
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
class LoginServiceTest {

    private static final Duration REFRESH_TTL = Duration.ofDays(30);

    @Mock
    private UserRepository userRepository;
    @Mock
    private UserResponseAssembler userResponseAssembler;
    @Mock
    private RefreshTokenStore refreshTokenStore;
    @Mock
    private JwtService jwtService;

    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    private LoginServiceImpl loginService;
    private User user;

    @BeforeEach
    void setUp() {
        loginService = new LoginServiceImpl(userRepository, userResponseAssembler,
                refreshTokenStore, jwtService, passwordEncoder,
                new JwtProperties("secret", Duration.ofHours(1), REFRESH_TTL));

        Role role = new Role();
        role.setId(UUID.randomUUID());
        role.setName("OWNER");
        user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail("owner@anekasnack.com");
        user.setFullName("Bapak Hasan");
        user.setPasswordHash(passwordEncoder.encode("password123"));
        user.setRole(role);
        user.setActive(true);
    }

    @Test
    void loginSuksesMenerbitkanTokenDanMencatatLastLogin() {
        when(userRepository.findByEmailWithRole("owner@anekasnack.com")).thenReturn(Optional.of(user));
        when(jwtService.generateAccessToken(user)).thenReturn("access-jwt");
        when(jwtService.generateOpaqueToken()).thenReturn("raw-refresh");
        when(jwtService.sha256Hex("raw-refresh")).thenReturn("hash-of-raw-refresh");

        LoginResponse response = loginService.execute(
                new LoginRequest("owner@anekasnack.com", "password123", Platform.WEB, null),
                "127.0.0.1", "JUnit");

        assertThat(response.accessToken()).isEqualTo("access-jwt");
        assertThat(response.refreshToken()).isEqualTo("raw-refresh");
        assertThat(response.accessExpiresIn()).isEqualTo(3600);
        assertThat(response.refreshExpiresIn()).isEqualTo(2_592_000);
        assertThat(user.getLastLoginAt()).isNotNull();

        // Yang disimpan ke Redis adalah HASH-nya, bukan raw token
        ArgumentCaptor<RefreshTokenData> dataCaptor = ArgumentCaptor.forClass(RefreshTokenData.class);
        verify(refreshTokenStore).save(eq("hash-of-raw-refresh"), dataCaptor.capture(), eq(REFRESH_TTL));
        assertThat(dataCaptor.getValue().userId()).isEqualTo(user.getId());
        assertThat(dataCaptor.getValue().ipAddress()).isEqualTo("127.0.0.1");
        assertThat(dataCaptor.getValue().userAgent()).isEqualTo("JUnit");
    }

    @Test
    void loginEmailTidakDikenalDitolakInvalidCredentials() {
        when(userRepository.findByEmailWithRole("nobody@anekasnack.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> loginService.execute(
                new LoginRequest("nobody@anekasnack.com", "password123", Platform.WEB, null), null, null))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.AUTH_INVALID_CREDENTIALS));
    }

    @Test
    void loginPasswordSalahDitolakInvalidCredentials() {
        when(userRepository.findByEmailWithRole("owner@anekasnack.com")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> loginService.execute(
                new LoginRequest("owner@anekasnack.com", "salah123", Platform.WEB, null), null, null))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.AUTH_INVALID_CREDENTIALS));
        verify(refreshTokenStore, never()).save(anyString(), any(), any());
    }

    @Test
    void loginUserNonaktifDitolakInvalidCredentials() {
        user.setActive(false);
        when(userRepository.findByEmailWithRole("owner@anekasnack.com")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> loginService.execute(
                new LoginRequest("owner@anekasnack.com", "password123", Platform.WEB, null), null, null))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.AUTH_INVALID_CREDENTIALS));
    }

    @Test
    void ownerLoginDariMobileDitolakPlatformNotAllowed() {
        when(userRepository.findByEmailWithRole("owner@anekasnack.com")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> loginService.execute(
                new LoginRequest("owner@anekasnack.com", "password123", Platform.MOBILE, null), null, null))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.AUTH_PLATFORM_NOT_ALLOWED));

        // Ditolak SEBELUM token terbit — sesi tidak boleh setengah jadi.
        verify(refreshTokenStore, never()).save(anyString(), any(), any());
        assertThat(user.getLastLoginAt()).isNull();
    }

    @Test
    void salesLoginDariWebDitolakPlatformNotAllowed() {
        user.getRole().setName("SALES_STAFF");
        user.setEmail("sales@anekasnack.com");
        when(userRepository.findByEmailWithRole("sales@anekasnack.com")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> loginService.execute(
                new LoginRequest("sales@anekasnack.com", "password123", Platform.WEB, null), null, null))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.AUTH_PLATFORM_NOT_ALLOWED));
    }

    /**
     * Yang dijaga di sini BUKAN sekadar "kode errornya benar", melainkan URUTAN
     * pemeriksaannya. Kalau platform diperiksa lebih dulu, beda pesan antara
     * "password salah" dan "platform salah" berubah jadi orakel: penyerang bisa
     * memetakan email mana yang milik owner cukup dengan mencoba login dari
     * mobile memakai password asal.
     */
    @Test
    void passwordSalahDariPlatformSalahTetapMenyebutInvalidCredentials() {
        when(userRepository.findByEmailWithRole("owner@anekasnack.com")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> loginService.execute(
                new LoginRequest("owner@anekasnack.com", "salah123", Platform.MOBILE, null), null, null))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.AUTH_INVALID_CREDENTIALS));
    }
}
