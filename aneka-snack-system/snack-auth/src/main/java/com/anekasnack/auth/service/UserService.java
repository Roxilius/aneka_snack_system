package com.anekasnack.auth.service;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.auth.model.CreateUserRequest;
import com.anekasnack.auth.model.ResetPasswordRequest;
import com.anekasnack.auth.model.UpdateUserRequest;
import com.anekasnack.auth.model.UserResponse;
import com.anekasnack.common.web.PageResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/**
 * Manajemen user oleh Owner (API_CONTRACT §4.1) sekaligus impl kontrak lintas modul
 * {@link UserClient} — pola yang sama dengan {@code OutletService extends OutletClient}.
 */
public interface UserService extends UserClient {

    PageResponse<UserResponse> list(String role, String search, Pageable pageable);

    UserResponse create(CreateUserRequest request);

    /** {@code selfId} = user yang sedang login — dilarang menonaktifkan dirinya. */
    UserResponse update(UUID id, UpdateUserRequest request, UUID selfId);

    /** Soft delete; {@code selfId} dilarang menghapus dirinya sendiri. */
    void delete(UUID id, UUID selfId);

    /**
     * Reset password STAF oleh Owner (API_CONTRACT §4.1) — tanpa password lama, karena
     * owner memang tidak tahu password stafnya.
     *
     * <p>Seluruh sesi web & refresh token milik {@code id} dicabut: password yang di-reset
     * hampir selalu berarti akunnya perlu direbut kembali dari keadaan yang tak diinginkan
     * (staf keluar, perangkat hilang), dan sesi lama yang tetap hidup membuat reset itu
     * tidak menyelesaikan apa pun.</p>
     *
     * <p>{@code selfId} dilarang mereset dirinya sendiri lewat sini — ia memakai
     * {@code POST /auth/change-password} yang mewajibkan password lama.</p>
     */
    void resetPassword(UUID id, ResetPasswordRequest request, UUID selfId);
}
