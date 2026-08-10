package com.anekasnack.auth.service.impl;

import com.anekasnack.auth.config.JwtProperties;
import com.anekasnack.auth.entity.User;
import com.anekasnack.auth.model.ChangePasswordRequest;
import com.anekasnack.auth.repository.UserRepository;
import com.anekasnack.auth.security.session.WebSessionService;
import com.anekasnack.auth.service.ChangePasswordService;
import com.anekasnack.auth.service.JwtService;
import com.anekasnack.auth.service.RefreshTokenStore;
import com.anekasnack.auth.service.RefreshTokenStore.RefreshTokenData;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.platform.client.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

/** Ganti password diri sendiri (API_CONTRACT §4.1). */
@Slf4j
@Service
@RequiredArgsConstructor
public class ChangePasswordServiceImpl implements ChangePasswordService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final WebSessionService webSessionService;
    private final RefreshTokenStore refreshTokenStore;
    private final JwtService jwtService;
    private final JwtProperties jwtProperties;

    @Override
    @Transactional
    public void execute(UUID selfId, ChangePasswordRequest request, String currentSid) {
        User user = userRepository.findByIdWithRole(selfId)
                .orElseThrow(() -> new ResourceNotFoundException("User " + selfId + " tidak ditemukan"));

        /*
         * Password lama WAJIB cocok. Tanpa pemeriksaan ini, sesi yang dicuri bisa
         * mengganti password dan mengunci pemilik aslinya keluar — kebalikan dari yang
         * seharusnya dilakukan fitur ini.
         *
         * Kodenya AUTH_INVALID_CREDENTIALS (401), sama dengan LoginServiceImpl: satu
         * kode untuk satu makna ("kredensial yang Anda ketik tidak cocok"). Layar yang
         * memanggilnya bercabang pada CODE ini untuk menempelkan pesan ke isian
         * "Password saat ini" — bukan pada string pesannya.
         */
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BusinessException(ErrorCode.AUTH_INVALID_CREDENTIALS,
                    "Password saat ini salah");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));

        /*
         * Cabut SEMUA sesi & refresh token — password diganti biasanya justru karena ada
         * akses lain yang perlu diputus, dan menyisakan satu pun membuat penggantian itu
         * tidak menyelesaikan apa pun. Termasuk refresh token milik sesi yang sedang
         * dipakai: ia hidup di Redis, bukan di cookie, jadi tidak bisa dikecualikan.
         */
        webSessionService.deleteAllForUser(selfId, currentSid);
        refreshTokenStore.revokeAll(selfId);

        /*
         * Lalu terbitkan pasangan token BARU untuk sesi yang sedang dipakai.
         *
         * Tanpa langkah ini, sesinya memang selamat — tapi hanya sampai access token-nya
         * habis (1 jam). Setelah itu SessionResolveFilter mencoba transparent refresh
         * dengan refresh token yang baru saja di-revoke, gagal, lalu menghapus sesinya:
         * pengguna terlempar ke halaman login satu jam setelah aksinya, tanpa sebab yang
         * terlihat. `currentSid` null = pemanggilnya mobile (memegang token sendiri, tak
         * punya sesi web) — di sana logout memang konsekuensi yang benar.
         */
        if (currentSid != null && !currentSid.isBlank()) {
            String accessToken = jwtService.generateAccessToken(user);
            String rawRefreshToken = jwtService.generateOpaqueToken();
            refreshTokenStore.save(jwtService.sha256Hex(rawRefreshToken),
                    new RefreshTokenData(selfId, null, null, Instant.now()),
                    jwtProperties.refreshTtl());
            webSessionService.updateTokens(currentSid, accessToken, rawRefreshToken);
        }

        log.info("Password user {} diganti sendiri", user.getEmail());
    }
}
