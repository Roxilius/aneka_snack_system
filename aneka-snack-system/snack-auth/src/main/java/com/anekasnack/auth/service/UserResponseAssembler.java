package com.anekasnack.auth.service;

import com.anekasnack.auth.entity.User;
import com.anekasnack.auth.model.UserResponse;
import com.anekasnack.auth.repository.RolePermissionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Perakit UserResponse + izin efektif format {@code resource:action}
 * (API_CONTRACT §2.1/§2.3) — dipakai LoginServiceImpl, MeServiceImpl, dan
 * UserServiceImpl.
 */
@Component
@RequiredArgsConstructor
public class UserResponseAssembler {

    private final RolePermissionRepository rolePermissionRepository;

    public UserResponse toResponse(User user) {
        return toResponse(user, new HashMap<>());
    }

    /**
     * Varian ber-memo untuk pemetaan LIST: izin per role hanya di-query
     * sekali per halaman (tanpa memo = N+1, satu query per baris user
     * padahal role cuma 3). Pemanggil mengoper map yang sama untuk seluruh
     * baris satu halaman.
     */
    public UserResponse toResponse(User user, Map<UUID, List<String>> permissionsByRole) {
        List<String> permissions = permissionsByRole.computeIfAbsent(
                user.getRole().getId(), rolePermissionRepository::findPermissionStrings);
        return new UserResponse(user.getId(), user.getEmail(), user.getFullName(), user.getPhone(),
                new UserResponse.RoleSummary(
                        user.getRole().getId(), user.getRole().getName(), permissions),
                user.isActive(), user.getLastLoginAt(), user.getCreatedAt());
    }
}
