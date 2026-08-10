package com.anekasnack.auth.service;

import com.anekasnack.auth.model.ChangePasswordRequest;

import java.util.UUID;

/**
 * Ganti password DIRI SENDIRI (API_CONTRACT §4.1). Service tersendiri, bukan menumpang
 * {@code UserService}: satu service per use case (pola {@link LogoutService}), dan yang
 * ini dipanggil oleh siapa pun yang login — bukan hanya pemegang {@code user:manage}.
 */
public interface ChangePasswordService {

    /**
     * @param selfId     user yang sedang login (subject JWT)
     * @param request    password lama (WAJIB diverifikasi) + password baru
     * @param currentSid sid sesi web yang sedang dipakai, agar ia tidak ikut dicabut —
     *                   {@code null} bila pemanggilnya mobile (tak punya sesi web).
     */
    void execute(UUID selfId, ChangePasswordRequest request, String currentSid);
}
