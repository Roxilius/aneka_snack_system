package com.anekasnack.auth.controller;

import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.model.PermissionResponse;
import com.anekasnack.auth.model.RoleResponse;
import com.anekasnack.auth.model.UpdateRolePermissionsRequest;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.service.RoleService;
import com.anekasnack.common.web.GlobalExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = RoleController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class RoleControllerTest extends ControllerTestSupport {

    @MockitoBean
    private RoleService roleService;

    private RoleResponse sampleRole() {
        return new RoleResponse(UUID.randomUUID(), "WAREHOUSE_STAFF", "Staf gudang",
                List.of(new PermissionResponse(UUID.randomUUID(), "stock", "view", null)));
    }

    @Test
    void getRolesTanpaTokenDitolak401() throws Exception {
        mockMvc.perform(get("/api/roles"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    /** Keputusan 17 Jul 2026: GET §4.2 pun Owner only (user:manage). */
    @Test
    void getRolesTanpaIzinUserManageDitolak403() throws Exception {
        mockMvc.perform(get("/api/roles")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "stock:view")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    void getRolesMengembalikanRoleBesertaPermissions() throws Exception {
        when(roleService.listRoles()).thenReturn(List.of(sampleRole()));

        mockMvc.perform(get("/api/roles")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "user:manage")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].name").value("WAREHOUSE_STAFF"))
                .andExpect(jsonPath("$.data[0].permissions[0].resource").value("stock"))
                .andExpect(jsonPath("$.data[0].permissions[0].action").value("view"));
    }

    @Test
    void getPermissionsMengembalikanKatalog() throws Exception {
        when(roleService.listPermissions()).thenReturn(List.of(
                new PermissionResponse(UUID.randomUUID(), "route", "create", "Buat route")));

        mockMvc.perform(get("/api/permissions")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "user:manage")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].resource").value("route"))
                .andExpect(jsonPath("$.data[0].action").value("create"));
    }

    @Test
    void putPermissionsMeneruskanKeService() throws Exception {
        UUID roleId = UUID.randomUUID();
        UUID permissionId = UUID.randomUUID();
        when(roleService.replacePermissions(eq(roleId), any(UpdateRolePermissionsRequest.class)))
                .thenReturn(sampleRole());

        mockMvc.perform(put("/api/roles/" + roleId + "/permissions")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "user:manage"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"permissionIds\":[\"" + permissionId + "\"]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Izin role berhasil diperbarui"))
                .andExpect(jsonPath("$.data.permissions").isArray());

        verify(roleService).replacePermissions(eq(roleId), any(UpdateRolePermissionsRequest.class));
    }

    @Test
    void putPermissionsKosongDitolak400() throws Exception {
        mockMvc.perform(put("/api/roles/" + UUID.randomUUID() + "/permissions")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "user:manage"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"permissionIds\":[]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.permissionIds").exists());

        verify(roleService, never()).replacePermissions(any(), any());
    }
}
