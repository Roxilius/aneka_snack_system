package com.anekasnack.auth.service.impl;

import com.anekasnack.auth.entity.Permission;
import com.anekasnack.auth.entity.Role;
import com.anekasnack.auth.entity.RolePermission;
import com.anekasnack.auth.model.RoleResponse;
import com.anekasnack.auth.model.UpdateRolePermissionsRequest;
import com.anekasnack.auth.repository.PermissionRepository;
import com.anekasnack.auth.repository.RolePermissionRepository;
import com.anekasnack.auth.repository.RoleRepository;
import com.anekasnack.auth.security.authorization.RolePermissionCache;
import com.anekasnack.common.event.AuditLogPublisher;
import com.anekasnack.common.exception.ResourceNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Sort;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RoleServiceTest {

    @Mock
    private RoleRepository roleRepository;
    @Mock
    private PermissionRepository permissionRepository;
    @Mock
    private RolePermissionRepository rolePermissionRepository;
    @Mock
    private RolePermissionCache rolePermissionCache;
    @Mock
    private AuditLogPublisher auditLogPublisher;

    @InjectMocks
    private RoleServiceImpl roleService;

    private Role warehouse;
    private Permission stockView;
    private Permission routeCreate;

    @BeforeEach
    void setUp() {
        warehouse = new Role();
        warehouse.setId(UUID.randomUUID());
        warehouse.setName("WAREHOUSE_STAFF");

        stockView = permission("stock", "view");
        routeCreate = permission("route", "create");
    }

    private static Permission permission(String resource, String action) {
        Permission p = new Permission();
        p.setId(UUID.randomUUID());
        p.setResource(resource);
        p.setAction(action);
        return p;
    }

    private static RolePermission mapping(UUID roleId, UUID permissionId) {
        RolePermission rp = new RolePermission();
        rp.setRoleId(roleId);
        rp.setPermissionId(permissionId);
        return rp;
    }

    // ---------- REPLACE PERMISSIONS ----------

    @Test
    void replaceMenggantiMappingLaluEvictCache() {
        List<UUID> ids = List.of(stockView.getId(), routeCreate.getId());
        when(roleRepository.findById(warehouse.getId())).thenReturn(Optional.of(warehouse));
        when(permissionRepository.findAllById(Set.copyOf(ids)))
                .thenReturn(List.of(stockView, routeCreate));

        RoleResponse response = roleService.replacePermissions(warehouse.getId(),
                new UpdateRolePermissionsRequest(ids));

        verify(rolePermissionRepository).deleteByRoleId(warehouse.getId());
        ArgumentCaptor<List<RolePermission>> saved = ArgumentCaptor.captor();
        verify(rolePermissionRepository).saveAll(saved.capture());
        assertThat(saved.getValue()).hasSize(2)
                .allSatisfy(rp -> assertThat(rp.getRoleId()).isEqualTo(warehouse.getId()));
        // KRITIS: tanpa evict, izin baru berlaku setelah TTL 15 menit.
        verify(rolePermissionCache).evict("WAREHOUSE_STAFF");
        assertThat(response.permissions()).hasSize(2);
        assertThat(response.permissions().getFirst().resource()).isEqualTo("route");
    }

    @Test
    void replacePermissionIdTakDikenalDitolak404TanpaEvict() {
        List<UUID> ids = List.of(stockView.getId(), routeCreate.getId());
        when(roleRepository.findById(warehouse.getId())).thenReturn(Optional.of(warehouse));
        when(permissionRepository.findAllById(Set.copyOf(ids)))
                .thenReturn(List.of(stockView)); // satu id tidak dikenal

        assertThatThrownBy(() -> roleService.replacePermissions(warehouse.getId(),
                new UpdateRolePermissionsRequest(ids)))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(rolePermissionRepository, never()).deleteByRoleId(any());
        verify(rolePermissionRepository, never()).saveAll(anyList());
        verify(rolePermissionCache, never()).evict(anyString());
    }

    @Test
    void replaceRoleTakDikenalDitolak404() {
        UUID roleId = UUID.randomUUID();
        when(roleRepository.findById(roleId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> roleService.replacePermissions(roleId,
                new UpdateRolePermissionsRequest(List.of(stockView.getId()))))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(rolePermissionCache, never()).evict(anyString());
    }

    // ---------- LIST ----------

    @Test
    void listRolesMenggabungkanPermissionPerRoleTanpaN1() {
        Role owner = new Role();
        owner.setId(UUID.randomUUID());
        owner.setName("OWNER");
        when(permissionRepository.findAll()).thenReturn(List.of(stockView, routeCreate));
        when(rolePermissionRepository.findAll()).thenReturn(List.of(
                mapping(owner.getId(), stockView.getId()),
                mapping(owner.getId(), routeCreate.getId()),
                mapping(warehouse.getId(), stockView.getId())));
        when(roleRepository.findAll(Sort.by("name"))).thenReturn(List.of(owner, warehouse));

        List<RoleResponse> roles = roleService.listRoles();

        assertThat(roles).hasSize(2);
        assertThat(roles.getFirst().name()).isEqualTo("OWNER");
        assertThat(roles.getFirst().permissions()).hasSize(2);
        assertThat(roles.getLast().permissions()).hasSize(1);
        assertThat(roles.getLast().permissions().getFirst().resource()).isEqualTo("stock");
    }

    @Test
    void listPermissionsUrutResourceAction() {
        when(permissionRepository.findAll(Sort.by("resource", "action")))
                .thenReturn(List.of(routeCreate, stockView));

        var permissions = roleService.listPermissions();

        assertThat(permissions).hasSize(2);
        assertThat(permissions.getFirst().id()).isEqualTo(routeCreate.getId());
    }
}
