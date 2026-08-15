package com.anekasnack.auth.model;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Profil user untuk /auth/me, login, dan list /users (API_CONTRACT §2.3, §4.1).
 * Tidak pernah memuat password_hash.
 */
public record UserResponse(
        UUID id,
        String email,
        String fullName,
        String phone,
        RoleSummary role,
        boolean isActive,
        LocalDateTime lastLoginAt,
        LocalDateTime createdAt
) {

    /**
     * Ringkasan role + izin efektif dalam format {@code resource:action}.
     *
     * <p><b>{@code id} ditambahkan 13 Agu 2026.</b> Tanpanya panel "Ubah pengguna" tidak
     * bisa memilih ulang peran yang sedang dipakai: pemilih peran mencari DI SERVER
     * (`GET /roles`) dan mencocokkan berdasarkan id, sedangkan respons ini hanya membawa
     * nama — sehingga form terbuka dengan isian Peran KOSONG, dan menyimpannya tanpa
     * menyentuh isian itu akan mengirim `roleId` kosong. Nama tidak bisa dipakai
     * sebagai gantinya: ia bukan kunci, dan mencocokkan lewat nama melahirkan
     * pemetaan kedua yang menyimpang begitu ada peran yang di-rename.</p>
     */
    public record RoleSummary(UUID id, String name, List<String> permissions) {
    }
}
