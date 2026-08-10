package com.anekasnack.auth.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request POST /users/{id}/reset-password — Owner only ({@code user:manage},
 * API_CONTRACT §4.1).
 *
 * <p>TIDAK meminta password lama: justru itu gunanya — owner memang tidak tahu password
 * stafnya, dan inilah satu-satunya jalan memulihkan akun staf yang lupa password. Guard
 * penggantinya ada di service: owner dilarang mereset password DIRINYA sendiri lewat sini
 * (sejalan larangan self-delete/self-deactivate); untuk dirinya ia memakai
 * {@code POST /auth/change-password} yang mewajibkan password lama.</p>
 *
 * <p>Panjang minimal 6 mencerminkan {@link CreateUserRequest} — password yang lahir dari
 * reset tidak boleh lebih lemah daripada password yang lahir dari pembuatan akun.</p>
 */
public record ResetPasswordRequest(
        @NotBlank @Size(min = 6, message = "Minimal 6 karakter") String newPassword
) {
}
