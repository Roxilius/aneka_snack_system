package com.anekasnack.auth.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request POST /auth/change-password — user yang sedang login, untuk DIRINYA sendiri
 * (API_CONTRACT §4.1).
 *
 * <p>{@code currentPassword} WAJIB diverifikasi: tanpa itu, sesi yang dicuri (laptop yang
 * ditinggal belum ter-logout) bisa mengganti password dan mengunci pemilik aslinya keluar
 * dari sistemnya sendiri.</p>
 */
public record ChangePasswordRequest(
        @NotBlank String currentPassword,
        @NotBlank @Size(min = 6, message = "Minimal 6 karakter") String newPassword
) {
}
