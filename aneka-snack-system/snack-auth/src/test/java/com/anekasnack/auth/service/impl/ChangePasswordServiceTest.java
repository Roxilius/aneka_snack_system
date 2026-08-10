package com.anekasnack.auth.service.impl;

import com.anekasnack.auth.config.JwtProperties;
import com.anekasnack.auth.entity.Role;
import com.anekasnack.auth.entity.User;
import com.anekasnack.auth.model.ChangePasswordRequest;
import com.anekasnack.auth.repository.UserRepository;
import com.anekasnack.auth.security.session.WebSessionService;
import com.anekasnack.auth.service.JwtService;
import com.anekasnack.auth.service.RefreshTokenStore;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Duration;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Ganti password diri sendiri (API_CONTRACT §4.1). Yang dijaga di sini bukan sekadar
 * "password tersimpan", melainkan tiga hal yang mudah salah dan mahal bila salah:
 * password lama benar-benar diverifikasi, sesi LAIN benar-benar dicabut, dan sesi yang
 * SEDANG dipakai tidak ikut jadi korban.
 */
@ExtendWith(MockitoExtension.class)
class ChangePasswordServiceTest {

    private static final UUID SELF_ID = UUID.fromString("550e8400-e29b-41d4-a716-446655440000");
    private static final String CURRENT_SID = "sid-yang-sedang-dipakai";

    @Mock
    private UserRepository userRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private WebSessionService webSessionService;
    @Mock
    private RefreshTokenStore refreshTokenStore;
    @Mock
    private JwtService jwtService;
    @Mock
    private JwtProperties jwtProperties;

    @InjectMocks
    private ChangePasswordServiceImpl service;

    private User self;

    @BeforeEach
    void setUp() {
        Role owner = new Role();
        owner.setId(UUID.randomUUID());
        owner.setName("OWNER");

        self = new User();
        self.setId(SELF_ID);
        self.setEmail("owner@anekasnack.com");
        self.setPasswordHash("$2a$10$hash-lama");
        self.setRole(owner);
    }

    private ChangePasswordRequest request() {
        return new ChangePasswordRequest("password123", "password-baru");
    }

    private void stubPenerbitanTokenBaru() {
        when(jwtService.generateAccessToken(self)).thenReturn("access-baru");
        when(jwtService.generateOpaqueToken()).thenReturn("refresh-baru");
        when(jwtService.sha256Hex("refresh-baru")).thenReturn("hash-refresh-baru");
        when(jwtProperties.refreshTtl()).thenReturn(Duration.ofDays(30));
    }

    @Test
    void passwordLamaSalahDitolakDanTidakMengubahApaPun() {
        when(userRepository.findByIdWithRole(SELF_ID)).thenReturn(Optional.of(self));
        when(passwordEncoder.matches("password123", "$2a$10$hash-lama")).thenReturn(false);

        assertThatThrownBy(() -> service.execute(SELF_ID, request(), CURRENT_SID))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.AUTH_INVALID_CREDENTIALS));

        assertThat(self.getPasswordHash()).isEqualTo("$2a$10$hash-lama");
        // Sesi orang lain tak boleh jadi korban tebakan password yang gagal.
        verify(webSessionService, never()).deleteAllForUser(any(), any());
        verify(refreshTokenStore, never()).revokeAll(any());
    }

    @Test
    void suksesMenyimpanHashBukanPlain() {
        when(userRepository.findByIdWithRole(SELF_ID)).thenReturn(Optional.of(self));
        when(passwordEncoder.matches("password123", "$2a$10$hash-lama")).thenReturn(true);
        when(passwordEncoder.encode("password-baru")).thenReturn("$2a$10$hash-baru");
        stubPenerbitanTokenBaru();

        service.execute(SELF_ID, request(), CURRENT_SID);

        assertThat(self.getPasswordHash()).isEqualTo("$2a$10$hash-baru");
        assertThat(self.getPasswordHash()).isNotEqualTo("password-baru");
    }

    @Test
    void sesiLainDicabutSementaraSesiBerjalanDiperbaruiBukanDihapus() {
        when(userRepository.findByIdWithRole(SELF_ID)).thenReturn(Optional.of(self));
        when(passwordEncoder.matches("password123", "$2a$10$hash-lama")).thenReturn(true);
        when(passwordEncoder.encode("password-baru")).thenReturn("$2a$10$hash-baru");
        stubPenerbitanTokenBaru();

        service.execute(SELF_ID, request(), CURRENT_SID);

        verify(webSessionService).deleteAllForUser(SELF_ID, CURRENT_SID);
        verify(refreshTokenStore).revokeAll(SELF_ID);
        /*
         * Pasangan token BARU wajib ditanam ke sesi berjalan. Tanpa langkah ini sesinya
         * memang tidak dihapus, tapi refresh token-nya sudah ikut di-revoke di atas —
         * sehingga satu jam kemudian transparent refresh gagal dan pengguna terlempar ke
         * halaman login tanpa sebab yang terlihat.
         */
        verify(refreshTokenStore).save(eq("hash-refresh-baru"), any(), eq(Duration.ofDays(30)));
        verify(webSessionService).updateTokens(CURRENT_SID, "access-baru", "refresh-baru");
    }

    @Test
    void tanpaSidMobileSeluruhSesiDicabutTanpaMenerbitkanTokenBaru() {
        when(userRepository.findByIdWithRole(SELF_ID)).thenReturn(Optional.of(self));
        when(passwordEncoder.matches("password123", "$2a$10$hash-lama")).thenReturn(true);
        when(passwordEncoder.encode("password-baru")).thenReturn("$2a$10$hash-baru");

        // Klien mobile memegang tokennya sendiri dan tidak punya sesi web — di sana
        // logout memang konsekuensi yang benar.
        service.execute(SELF_ID, request(), null);

        verify(webSessionService).deleteAllForUser(SELF_ID, null);
        verify(webSessionService, never()).updateTokens(any(), any(), any());
        verify(refreshTokenStore, never()).save(any(), any(), any());
    }
}
