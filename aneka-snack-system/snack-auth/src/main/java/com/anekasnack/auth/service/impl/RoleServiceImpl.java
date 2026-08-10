package com.anekasnack.auth.service.impl;

import com.anekasnack.auth.entity.Permission;
import com.anekasnack.auth.entity.Role;
import com.anekasnack.auth.entity.RolePermission;
import com.anekasnack.auth.model.PermissionResponse;
import com.anekasnack.auth.model.RoleResponse;
import com.anekasnack.auth.model.UpdateRolePermissionsRequest;
import com.anekasnack.auth.repository.PermissionRepository;
import com.anekasnack.auth.repository.RolePermissionRepository;
import com.anekasnack.auth.repository.RoleRepository;
import com.anekasnack.auth.security.authorization.RolePermissionCache;
import com.anekasnack.auth.service.RoleService;
import com.anekasnack.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Role & permission RBAC (API_CONTRACT §4.2). Seluruh data kecil (3 role, ±30 permission). */
@Slf4j
@Service
@RequiredArgsConstructor
public class RoleServiceImpl implements RoleService {

    private static final Comparator<PermissionResponse> PERMISSION_ORDER =
            Comparator.comparing(PermissionResponse::resource)
                    .thenComparing(PermissionResponse::action);

    private final RoleRepository roleRepository;
    private final PermissionRepository permissionRepository;
    private final RolePermissionRepository rolePermissionRepository;
    private final RolePermissionCache rolePermissionCache;

    @Override
    @Transactional(readOnly = true)
    public List<RoleResponse> listRoles() {
        // 3 query flat lalu digabung di memori — tanpa N+1 dan tanpa mapping ORM
        // (RolePermission memang menyimpan UUID polos, PDD §2.4.2).
        Map<UUID, PermissionResponse> permissionsById = permissionRepository.findAll().stream()
                .collect(Collectors.toMap(Permission::getId, RoleServiceImpl::toResponse));
        Map<UUID, List<PermissionResponse>> byRole = rolePermissionRepository.findAll().stream()
                .collect(Collectors.groupingBy(RolePermission::getRoleId,
                        Collectors.mapping(rp -> permissionsById.get(rp.getPermissionId()),
                                Collectors.toList())));
        return roleRepository.findAll(Sort.by("name")).stream()
                .map(role -> toResponse(role,
                        byRole.getOrDefault(role.getId(), List.of()).stream()
                                .sorted(PERMISSION_ORDER).toList()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<PermissionResponse> listPermissions() {
        return permissionRepository.findAll(Sort.by("resource", "action")).stream()
                .map(RoleServiceImpl::toResponse)
                .toList();
    }

    @Override
    @Transactional
    public RoleResponse replacePermissions(UUID roleId, UpdateRolePermissionsRequest request) {
        Role role = roleRepository.findById(roleId)
                .orElseThrow(() -> new ResourceNotFoundException("Role " + roleId + " tidak ditemukan"));
        Set<UUID> ids = new LinkedHashSet<>(request.permissionIds());
        Map<UUID, Permission> found = permissionRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Permission::getId, Function.identity()));
        if (found.size() != ids.size()) {
            List<UUID> missing = ids.stream().filter(id -> !found.containsKey(id)).toList();
            throw new ResourceNotFoundException("Permission tidak ditemukan: " + missing);
        }
        rolePermissionRepository.deleteByRoleId(roleId);
        rolePermissionRepository.saveAll(ids.stream().map(pid -> {
            RolePermission mapping = new RolePermission();
            mapping.setRoleId(roleId);
            mapping.setPermissionId(pid);
            return mapping;
        }).toList());
        // KRITIS: tanpa evict, izin baru terasa setelah TTL cache 15 menit.
        rolePermissionCache.evict(role.getName());
        log.info("Mapping izin role {} diganti: {} izin", role.getName(), ids.size());
        return toResponse(role, found.values().stream()
                .map(RoleServiceImpl::toResponse).sorted(PERMISSION_ORDER).toList());
    }

    private static PermissionResponse toResponse(Permission permission) {
        return new PermissionResponse(permission.getId(), permission.getResource(),
                permission.getAction(), permission.getDescription());
    }

    private static RoleResponse toResponse(Role role, List<PermissionResponse> permissions) {
        return new RoleResponse(role.getId(), role.getName(), role.getDescription(), permissions);
    }
}
