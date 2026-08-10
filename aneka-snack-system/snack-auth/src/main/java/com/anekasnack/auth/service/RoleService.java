package com.anekasnack.auth.service;

import com.anekasnack.auth.model.PermissionResponse;
import com.anekasnack.auth.model.RoleResponse;
import com.anekasnack.auth.model.UpdateRolePermissionsRequest;

import java.util.List;
import java.util.UUID;

/** Role & permission RBAC (API_CONTRACT §4.2). */
public interface RoleService {

    List<RoleResponse> listRoles();

    List<PermissionResponse> listPermissions();

    /** Replace seluruh mapping role→permission lalu evict cache izin role. */
    RoleResponse replacePermissions(UUID roleId, UpdateRolePermissionsRequest request);
}
