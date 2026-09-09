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
import com.anekasnack.common.event.AuditLogPublisher;
import com.anekasnack.common.event.AuditSnapshot;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.platform.client.ErrorCode;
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

    /**
     * Izin yang menjaga layar Pengguna & Peran itu sendiri (§4.1/§4.2). Dicabut dari
     * peran terakhir yang memilikinya = tak ada lagi yang bisa mengembalikan izin apa
     * pun lewat API — lihat {@link ErrorCode#ROLE_LOCKOUT_FORBIDDEN}.
     */
    private static final String SELF_GOVERNING_PERMISSION = "user:manage";

    private final RoleRepository roleRepository;
    private final PermissionRepository permissionRepository;
    private final RolePermissionRepository rolePermissionRepository;
    private final RolePermissionCache rolePermissionCache;
    private final AuditLogPublisher auditLogPublisher;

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
        /*
         * Potret DULU, sebelum satu baris pun disentuh — aturan yang sama dengan
         * UserServiceImpl.update. Di sini sebabnya bukan dirty-checking melainkan
         * deleteByRoleId di bawah: sesudahnya query yang sama mengembalikan daftar
         * KOSONG, dan jejak auditnya akan melaporkan peran yang tak pernah punya izin
         * apa pun sedang diberi izin — diff yang rapi dan sepenuhnya salah.
         */
        List<String> before = rolePermissionRepository.findPermissionStrings(roleId);
        Set<UUID> ids = new LinkedHashSet<>(request.permissionIds());
        Map<UUID, Permission> found = permissionRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Permission::getId, Function.identity()));
        if (found.size() != ids.size()) {
            List<UUID> missing = ids.stream().filter(id -> !found.containsKey(id)).toList();
            throw new ResourceNotFoundException("Permission tidak ditemukan: " + missing);
        }
        List<PermissionResponse> after = found.values().stream()
                .map(RoleServiceImpl::toResponse).sorted(PERMISSION_ORDER).toList();
        List<String> afterKeys = after.stream().map(RoleServiceImpl::permissionKey).toList();
        guardLockout(role, before, afterKeys);

        rolePermissionRepository.deleteByRoleId(roleId);
        rolePermissionRepository.saveAll(ids.stream().map(pid -> {
            RolePermission mapping = new RolePermission();
            mapping.setRoleId(roleId);
            mapping.setPermissionId(pid);
            return mapping;
        }).toList());
        // KRITIS: tanpa evict, izin baru terasa setelah TTL cache 15 menit.
        rolePermissionCache.evict(role.getName());
        auditLogPublisher.publish("role_permissions", roleId, "UPDATE",
                auditSnapshot(role, before), auditSnapshot(role, afterKeys),
                "Izin peran " + role.getName() + " diubah: "
                        + before.size() + " → " + afterKeys.size() + " izin");
        log.info("Mapping izin role {} diganti: {} izin", role.getName(), ids.size());
        return toResponse(role, after);
    }

    /**
     * Menolak penggantian yang menghabiskan pemegang terakhir {@code user:manage}
     * (UC-O-14 E2).
     *
     * <p>Dipanggil SEBELUM {@code deleteByRoleId}: sesudahnya peran ini sudah tak
     * memegang apa pun, sehingga hitungan "berapa peran lain yang masih punya" tetap
     * benar tapi transaksinya sudah membawa perubahan yang harus di-rollback.
     * Menolak lebih awal membuat penolakan tidak bergantung pada rollback.
     *
     * <p>Yang diperiksa hanya arah PENCABUTAN. Peran yang memang tak pernah memegang
     * izin ini bebas disimpan berkali-kali tanpa menyentuh query hitungan sama sekali.
     */
    private void guardLockout(Role role, List<String> before, List<String> after) {
        if (!before.contains(SELF_GOVERNING_PERMISSION) || after.contains(SELF_GOVERNING_PERMISSION)) {
            return;
        }
        long others = rolePermissionRepository
                .countOtherRolesWithPermission(SELF_GOVERNING_PERMISSION, role.getId());
        if (others == 0) {
            throw new BusinessException(ErrorCode.ROLE_LOCKOUT_FORBIDDEN,
                    "Peran " + role.getName() + " adalah satu-satunya pemegang izin "
                            + SELF_GOVERNING_PERMISSION + "; berikan izin itu ke peran lain "
                            + "lebih dulu sebelum mencabutnya di sini");
        }
    }

    /**
     * Potret izin peran untuk jejak audit (FR-AUDIT-01).
     *
     * <p>Isinya daftar {@code resource:action} yang SUDAH TERURUT — bukan urutan
     * penyimpanan maupun urutan centang di layar. Dialog UC-O-24 membandingkan kedua
     * sisi baris demi baris, dan daftar yang urutannya berpindah membuat seluruh isinya
     * tersorot sebagai "berubah" pada penyimpanan yang hanya menambah satu izin.
     *
     * <p>{@code permissionCount} ikut dicatat meski bisa dihitung dari daftarnya: ia
     * yang terbaca di ringkasan tanpa perlu membuka dialog, dan pada peran OWNER
     * daftarnya 68 baris.
     */
    private static Map<String, Object> auditSnapshot(Role role, List<String> permissions) {
        return AuditSnapshot.of()
                .put("role", role.getName())
                .put("permissionCount", permissions.size())
                .put("permissions", permissions.stream().sorted().toList())
                .build();
    }

    private static String permissionKey(PermissionResponse permission) {
        return permission.resource() + ":" + permission.action();
    }

    private static PermissionResponse toResponse(Permission permission) {
        return new PermissionResponse(permission.getId(), permission.getResource(),
                permission.getAction(), permission.getDescription());
    }

    private static RoleResponse toResponse(Role role, List<PermissionResponse> permissions) {
        return new RoleResponse(role.getId(), role.getName(), role.getDescription(), permissions);
    }
}
