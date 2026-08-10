package com.anekasnack.auth.model;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

/**
 * Request PUT /users/{id} — Owner only (API_CONTRACT §4.1).
 *
 * <p>{@code email} ditambahkan 10 Agu 2026 (pelunasan utang identitas akun): sebelumnya
 * email akun PERMANEN begitu dibuat, sehingga satu huruf salah ketik membuat akun itu
 * selamanya salah — dan jalan pintas "hapus lalu buat ulang" juga buntu karena
 * {@code users.email} UNIQUE global menembus soft-delete (DB_SCHEMA §3.1).</p>
 *
 * <p>{@code password} SENGAJA tidak ada di sini: mengganti password mencabut sesi user,
 * konsekuensi yang sama sekali berbeda dari menyunting profil. Ia punya jalurnya sendiri
 * ({@code POST /users/{id}/reset-password} &amp; {@code POST /auth/change-password}).</p>
 */
public record UpdateUserRequest(
        @NotBlank @Email String email,
        @NotBlank String fullName,
        String phone,
        @NotNull UUID roleId,
        @NotNull Boolean isActive
) {
}
