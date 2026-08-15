package com.anekasnack.auth.controller;

import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.model.CreateUserRequest;
import com.anekasnack.auth.model.UserResponse;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.service.UserService;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.platform.client.ErrorCode;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = UserController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class UserControllerTest extends ControllerTestSupport {

    @MockitoBean
    private UserService userService;

    private UserResponse sample() {
        return new UserResponse(UUID.randomUUID(), "uda@anekasnack.com", "Uda Joni",
                "+628111222333", new UserResponse.RoleSummary(UUID.randomUUID(), "SALES_STAFF", List.of("outlet:create")),
                true, null, LocalDateTime.now());
    }

    @Test
    void getTanpaTokenDitolak401() throws Exception {
        mockMvc.perform(get("/api/users"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    @Test
    void getTanpaIzinUserManageDitolak403() throws Exception {
        mockMvc.perform(get("/api/users")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("SALES_STAFF", "outlet:create")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    void getDenganUserManageMengembalikanPage() throws Exception {
        when(userService.list(eq("SALES_STAFF"), eq("Uda"), any()))
                .thenReturn(new PageResponse<>(List.of(sample()),
                        new PageResponse.Metadata(0, 20, 1, 1, true, true, false)));

        mockMvc.perform(get("/api/users?role=SALES_STAFF&search=Uda")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "user:manage")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].email").value("uda@anekasnack.com"))
                .andExpect(jsonPath("$.data.content[0].role.name").value("SALES_STAFF"))
                .andExpect(jsonPath("$.data.metadata.totalElements").value(1));
    }

    @Test
    void postDenganIzinBerhasil201() throws Exception {
        when(userService.create(any(CreateUserRequest.class))).thenReturn(sample());

        mockMvc.perform(post("/api/users")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "user:manage"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"uda@anekasnack.com","password":"password123",
                                 "fullName":"Uda Joni","phone":"+628111222333",
                                 "roleId":"%s"}""".formatted(UUID.randomUUID())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value(201))
                .andExpect(jsonPath("$.data.email").value("uda@anekasnack.com"));
    }

    @Test
    void postBodyTidakValidDitolak400DenganPetaField() throws Exception {
        mockMvc.perform(post("/api/users")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "user:manage"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"bukan-email\",\"password\":\"123\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.email").exists())
                .andExpect(jsonPath("$.errors.fields.password").exists())
                .andExpect(jsonPath("$.errors.fields.fullName").exists())
                .andExpect(jsonPath("$.errors.fields.roleId").exists());
    }

    @Test
    void putMeneruskanIdDiriKeService() throws Exception {
        UUID target = UUID.randomUUID();
        when(userService.update(eq(target), any(), eq(USER_ID))).thenReturn(sample());

        mockMvc.perform(put("/api/users/" + target)
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "user:manage"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"uda@anekasnack.com","fullName":"Uda Joni","phone":null,
                                 "roleId":"%s","isActive":true}""".formatted(UUID.randomUUID())))
                .andExpect(status().isOk());

        verify(userService).update(eq(target), any(), eq(USER_ID));
    }

    /** Email kini WAJIB di PUT (pelunasan utang identitas akun, 10 Agu 2026). */
    @Test
    void putTanpaEmailDitolak400() throws Exception {
        mockMvc.perform(put("/api/users/" + UUID.randomUUID())
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "user:manage"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Uda Joni","phone":null,
                                 "roleId":"%s","isActive":true}""".formatted(UUID.randomUUID())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.email").exists());
    }

    @Test
    void deleteDiriSendiriDipetakan400ValidationFailed() throws Exception {
        org.mockito.Mockito.doThrow(new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Tidak bisa menghapus akun sendiri"))
                .when(userService).delete(USER_ID, USER_ID);

        mockMvc.perform(delete("/api/users/" + USER_ID)
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "user:manage")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.message").value("Tidak bisa menghapus akun sendiri"));
    }

    // ---------- RESET PASSWORD (§4.1) ----------

    @Test
    void resetPasswordTanpaIzinUserManageDitolak403() throws Exception {
        mockMvc.perform(post("/api/users/" + UUID.randomUUID() + "/reset-password")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "stock:view"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newPassword\":\"password-baru\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    void resetPasswordMeneruskanIdDiriKeService() throws Exception {
        UUID target = UUID.randomUUID();

        mockMvc.perform(post("/api/users/" + target + "/reset-password")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "user:manage"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newPassword\":\"password-baru\"}"))
                .andExpect(status().isOk());

        // selfId dari subject JWT — dasar guard "tidak bisa mereset akun sendiri".
        verify(userService).resetPassword(eq(target), any(), eq(USER_ID));
    }

    @Test
    void resetPasswordTerlaluPendekDitolak400() throws Exception {
        mockMvc.perform(post("/api/users/" + UUID.randomUUID() + "/reset-password")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "user:manage"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newPassword\":\"12345\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.newPassword").exists());
    }

    @Test
    void resetPasswordDiriSendiriDipetakan400ValidationFailed() throws Exception {
        org.mockito.Mockito.doThrow(new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Tidak bisa mereset password akun sendiri — pakai ganti password"))
                .when(userService).resetPassword(eq(USER_ID), any(), eq(USER_ID));

        mockMvc.perform(post("/api/users/" + USER_ID + "/reset-password")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "user:manage"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newPassword\":\"password-baru\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.code").value("VALIDATION_FAILED"));
    }
}
