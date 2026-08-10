package com.anekasnack.auth.controller;

import com.anekasnack.auth.model.PermissionResponse;
import com.anekasnack.auth.model.RoleResponse;
import com.anekasnack.auth.model.UpdateRolePermissionsRequest;
import com.anekasnack.auth.service.RoleService;
import com.anekasnack.common.web.ApiResponse;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/**
 * Endpoint role & permission RBAC (API_CONTRACT §4.2). Kontrak tidak menandai
 * GET-nya, tapi SEMUA dijaga {@code user:manage} (keputusan 17 Jul 2026:
 * data izin adalah bagian manajemen user, Owner only). Mapping di level
 * method karena base path /roles dan /permissions berbeda.
 */
@Slf4j
@RestController
@RequiredArgsConstructor
@Tag(name = "Roles Management")
public class RoleController {

    private final RoleService roleService;

    @GetMapping("/api/roles")
    @PreAuthorize("hasAuthority('user:manage')")
    public ApiResponse<List<RoleResponse>> listRoles(HttpServletRequest http) {
        return ApiResponse.ok(roleService.listRoles(),
                "Operation successful", http.getRequestURI());
    }

    @GetMapping("/api/permissions")
    @PreAuthorize("hasAuthority('user:manage')")
    public ApiResponse<List<PermissionResponse>> listPermissions(HttpServletRequest http) {
        return ApiResponse.ok(roleService.listPermissions(),
                "Operation successful", http.getRequestURI());
    }

    @PutMapping("/api/roles/{id}/permissions")
    @PreAuthorize("hasAuthority('user:manage')")
    public ApiResponse<RoleResponse> replacePermissions(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateRolePermissionsRequest request,
            HttpServletRequest http) {
        return ApiResponse.ok(roleService.replacePermissions(id, request),
                "Izin role berhasil diperbarui", http.getRequestURI());
    }
}
