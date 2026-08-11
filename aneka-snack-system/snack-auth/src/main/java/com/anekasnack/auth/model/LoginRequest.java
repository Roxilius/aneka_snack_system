package com.anekasnack.auth.model;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * Request POST /auth/login (API_CONTRACT §2.1 + amandemen 16 Jul 2026):
 * {@code platform} menentukan alur token — WEB memakai opaque session
 * cookie (JWT tidak pernah ke browser), MOBILE menerima token di body.
 *
 * <p>{@code platform} WAJIB sejak 11 Agu 2026. Sebelumnya ia opsional dan
 * di-default ke {@code MOBILE} agar contoh kontrak lama (email+password saja)
 * tetap valid. Default itu menjadi berbahaya setelah
 * {@link com.anekasnack.auth.security.RolePlatformPolicy} menolak kombinasi
 * role × platform yang salah: owner yang lupa mengirim field ini akan
 * diperlakukan sebagai login mobile lalu ditolak, dengan pesan yang
 * menyalahkan platform — padahal yang hilang cuma satu field. Lebih baik
 * gagal sebagai VALIDATION_FAILED yang menyebut field-nya.</p>
 */
public record LoginRequest(
        @NotBlank @Email String email,
        @NotBlank String password,
        @NotNull Platform platform,
        Boolean rememberMe
) {

    public LoginRequest {
        if (rememberMe == null) {
            rememberMe = false;
        }
    }

    public enum Platform { WEB, MOBILE }
}
