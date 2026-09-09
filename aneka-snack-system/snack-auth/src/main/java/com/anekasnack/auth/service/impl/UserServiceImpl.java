package com.anekasnack.auth.service.impl;

import com.anekasnack.auth.client.UserClientResponse;
import com.anekasnack.auth.entity.Role;
import com.anekasnack.auth.entity.User;
import com.anekasnack.auth.model.CreateUserRequest;
import com.anekasnack.auth.model.ResetPasswordRequest;
import com.anekasnack.auth.model.UpdateUserRequest;
import com.anekasnack.auth.model.UserResponse;
import com.anekasnack.auth.repository.RoleRepository;
import com.anekasnack.auth.repository.UserRepository;
import com.anekasnack.auth.security.authorization.RolePermissionCache;
import com.anekasnack.auth.security.session.WebSessionService;
import com.anekasnack.auth.service.RefreshTokenStore;
import com.anekasnack.auth.service.UserResponseAssembler;
import com.anekasnack.auth.service.UserService;
import com.anekasnack.common.event.AuditLogPublisher;
import com.anekasnack.common.event.AuditSnapshot;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.platform.client.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Manajemen user oleh Owner (API_CONTRACT §4.1). Email unik GLOBAL termasuk
 * baris soft-deleted (constraint users.email); guard bisnis: user tidak boleh
 * menghapus / menonaktifkan / mereset password dirinya sendiri.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class UserServiceImpl implements UserService {

    private final AuditLogPublisher auditLogPublisher;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UserResponseAssembler assembler;
    private final PasswordEncoder passwordEncoder;
    private final RolePermissionCache rolePermissionCache;
    private final WebSessionService webSessionService;
    private final RefreshTokenStore refreshTokenStore;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<UserResponse> list(String role, String search, Pageable pageable) {
        // Memo izin per role untuk satu halaman: tanpa ini assembler query
        // permission per BARIS user (N+1) padahal role hanya 3.
        Map<UUID, List<String>> permissionsByRole = new HashMap<>();
        return PageResponses.from(userRepository
                .search(blankToNull(role), likePattern(search), pageable)
                .map(user -> assembler.toResponse(user, permissionsByRole)));
    }

    @Override
    @Transactional
    public UserResponse create(CreateUserRequest request) {
        if (userRepository.existsByEmailIncludingDeleted(request.email())) {
            throw new BusinessException(ErrorCode.DUPLICATE_RESOURCE,
                    "User dengan email '" + request.email() + "' sudah ada");
        }
        Role role = findRole(request.roleId());
        User user = new User();
        user.setEmail(request.email());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFullName(request.fullName());
        user.setPhone(request.phone());
        user.setRole(role);
        // saveAndFlush: @CreationTimestamp baru terisi saat flush — tanpa ini
        // createdAt di response create selalu null.
        User saved = userRepository.saveAndFlush(user);
        UserResponse response = assembler.toResponse(saved);
        auditLogPublisher.publish("users", saved.getId(), "CREATE",
                null, auditSnapshot(saved), "Pengguna '" + saved.getEmail() + "' dibuat");
        log.info("User {} dibuat dengan role {}", response.email(), role.getName());
        return response;
    }

    @Override
    @Transactional
    public UserResponse update(UUID id, UpdateUserRequest request, UUID selfId) {
        User user = findUser(id);
        if (id.equals(selfId) && !request.isActive()) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Tidak bisa menonaktifkan akun sendiri");
        }
        /*
         * Keunikan email diperiksa HANYA bila alamatnya benar-benar berubah, dan
         * perbandingannya case-insensitive karena indeks uniknya lower(email) —
         * mengubah "Uda@x.com" jadi "uda@x.com" bukan perubahan bagi DB.
         *
         * Sesi user SENGAJA TIDAK dicabut di sini (berbeda dari ganti password).
         * Identitas sesi & JWT memakai userId (klaim `sub`); `email` hanya klaim
         * tambahan yang tidak dipakai untuk otorisasi apa pun, dan /auth/me membaca
         * ulang dari DB sehingga layar langsung menampilkan email baru. Yang tertinggal
         * hanya salinan `email` di WebSessionData + klaim JWT yang basi sampai token
         * berikutnya — itu bukan bug, dan login ulang paksa demi sekadar ganti email
         * adalah hukuman yang tak perlu. Yang berubah setelah ini: user login memakai
         * email BARU.
         */
        if (!user.getEmail().equalsIgnoreCase(request.email())
                && userRepository.existsByEmailIncludingDeletedAndIdNot(request.email(), id)) {
            throw new BusinessException(ErrorCode.DUPLICATE_RESOURCE,
                    "User dengan email '" + request.email() + "' sudah ada");
        }
        // Potret DULU — entity dirty-checked; sesudah setter, before == after.
        Map<String, Object> before = auditSnapshot(user);
        user.setEmail(request.email());
        user.setFullName(request.fullName());
        user.setPhone(request.phone());
        user.setRole(findRole(request.roleId()));
        user.setActive(request.isActive());
        // Ganti role / nonaktif berlaku SEKETIKA di token lama (evict
        // after-commit): filter membaca akses user dari cache ini.
        rolePermissionCache.evictUser(id);
        auditLogPublisher.publish("users", id, "UPDATE",
                before, auditSnapshot(user), "Pengguna '" + user.getEmail() + "' diubah");
        return assembler.toResponse(user);
    }

    @Override
    @Transactional
    public void delete(UUID id, UUID selfId) {
        if (id.equals(selfId)) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Tidak bisa menghapus akun sendiri");
        }
        User user = findUser(id);
        Map<String, Object> before = auditSnapshot(user);
        // @SQLDelete pada User: delete() = soft delete (set deleted_at).
        userRepository.delete(user);
        rolePermissionCache.evictUser(id);
        auditLogPublisher.publish("users", id, "DELETE",
                before, null, "Pengguna '" + user.getEmail() + "' dihapus");
        log.info("User {} dihapus (soft)", user.getEmail());
    }

    @Override
    @Transactional
    public void resetPassword(UUID id, ResetPasswordRequest request, UUID selfId) {
        // Larangan yang sekeluarga dengan self-delete/self-deactivate di atas: kalau owner
        // bisa mereset dirinya tanpa password lama, siapa pun yang menemukan laptopnya
        // belum ter-logout bisa mengunci owner keluar dari sistemnya sendiri.
        if (id.equals(selfId)) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Tidak bisa mereset password akun sendiri — pakai ganti password");
        }
        User user = findUser(id);
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        // Sesi web DAN refresh token mobile sama-sama dicabut: password baru yang tidak
        // memutus akses lama tidak menyelesaikan apa pun.
        webSessionService.deleteAllForUser(id, null);
        refreshTokenStore.revokeAll(id);
        /*
         * before/after sengaja KEDUANYA null. Yang berubah adalah satu-satunya field yang
         * tidak boleh pernah muncul di layar audit, dan sepasang objek kosong berdampingan
         * di dialog terbaca sebagai "tidak ada yang berubah" — persis kebalikan dari yang
         * terjadi. Ringkasannyalah yang membawa seluruh kabarnya.
         */
        auditLogPublisher.publish("users", id, "UPDATE", null, null,
                "Password '" + user.getEmail() + "' di-reset; seluruh sesinya diputus");
        log.info("Password user {} di-reset oleh {}", user.getEmail(), selfId);
    }

    /**
     * Kontrak lintas modul ({@link com.anekasnack.auth.client.UserClient}).
     *
     * <p>TIDAK di-cache, berbeda dari {@code OutletClient}: pemakaiannya sejauh ini
     * hanya melabeli daftar riwayat yang sudah berhalaman, dan lookup-nya primary key.
     * Menambah lapisan cache di sini berarti menambah jalur invalidasi (nama user
     * berubah saat Owner menyunting profil) demi kueri yang belum terbukti panas.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public Optional<UserClientResponse> getUser(UUID userId) {
        return userRepository.findAllByIdIncludingDeleted(List.of(userId)).stream()
                .findFirst()
                .map(UserServiceImpl::toClientResponse);
    }

    @Override
    @Transactional(readOnly = true)
    public List<UserClientResponse> getUsers(Collection<UUID> userIds) {
        // `in ()` kosong bukan SQL yang sah — daftar tanpa satu pun user berhenti di sini.
        if (userIds == null || userIds.isEmpty()) return List.of();
        return userRepository.findAllByIdIncludingDeleted(userIds).stream()
                .map(UserServiceImpl::toClientResponse)
                .toList();
    }

    /**
     * TIDAK di-cache, alasan yang sama dengan {@link #getUser}: satu query berindeks per
     * pembukaan layar penilaian, sementara invalidasinya harus ikut setiap perubahan nama,
     * role, DAN status aktif user. Cache-nya baru layak dibayar bila terbukti panas.
     */
    @Override
    @Transactional(readOnly = true)
    public List<UserClientResponse> listActiveByRole(String roleName) {
        // Role yang tak dikenal cukup menghasilkan daftar kosong, bukan 404: pemanggilnya
        // adalah laporan, dan laporan tanpa baris tetap laporan yang sah.
        if (roleName == null || roleName.isBlank()) return List.of();
        return userRepository.findActiveByRoleName(roleName).stream()
                .map(UserServiceImpl::toClientResponse)
                .toList();
    }

    private static UserClientResponse toClientResponse(User user) {
        return new UserClientResponse(user.getId(), user.getFullName(), user.getEmail());
    }

    private User findUser(UUID id) {
        return userRepository.findByIdWithRole(id)
                .orElseThrow(() -> new ResourceNotFoundException("User " + id + " tidak ditemukan"));
    }

    /**
     * Potret pengguna untuk jejak audit (FR-AUDIT-01).
     *
     * <p><b>ALLOWLIST, dan itu bukan gaya penulisan melainkan pagar.</b> Yang menerima
     * potret ini men-serialisasi objek apa pun yang diberikan kepadanya, jadi menyerahkan
     * entity {@link User} langsung akan menyalin {@code passwordHash} ke
     * {@code reporting.audit_logs} — tabel yang justru DIPAJANG di layar owner oleh
     * UC-O-24. Field baru pada {@code User} tidak ikut ke sini dengan sendirinya, dan itu
     * memang arah kegagalan yang diinginkan: jejak yang kurang satu field bisa diperbaiki,
     * kredensial yang bocor ke tabel yang bisa dibaca tidak.
     *
     * <p>Jangan pernah mengganti method ini dengan refleksi, {@code valueToTree}, atau
     * salinan seluruh baris.
     */
    private Map<String, Object> auditSnapshot(User user) {
        return AuditSnapshot.of()
                .put("email", user.getEmail())
                .put("fullName", user.getFullName())
                .put("phone", user.getPhone())
                .put("role", user.getRole() == null ? null : user.getRole().getName())
                .put("isActive", user.isActive())
                .build();
    }

    private Role findRole(UUID roleId) {
        return roleRepository.findById(roleId)
                .orElseThrow(() -> new ResourceNotFoundException("Role " + roleId + " tidak ditemukan"));
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    /** Pola %...% lowercase dibangun di sini — lihat catatan lower(bytea) di repository. */
    private static String likePattern(String search) {
        return search == null || search.isBlank()
                ? null
                : "%" + search.toLowerCase(Locale.ROOT) + "%";
    }
}
