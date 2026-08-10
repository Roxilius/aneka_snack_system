package com.anekasnack.auth.controller;

import com.anekasnack.auth.model.CreateUserRequest;
import com.anekasnack.auth.model.ResetPasswordRequest;
import com.anekasnack.auth.model.UpdateUserRequest;
import com.anekasnack.auth.model.UserResponse;
import com.anekasnack.auth.service.UserService;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Endpoint manajemen user (API_CONTRACT §4.1) — semua Owner only via izin
 * {@code user:manage} (ter-seed hanya untuk OWNER; delegasi tetap mungkin
 * lewat data role_permissions). Controller tipis tanpa try-catch:
 * GlobalExceptionHandler (snack-common) yang memetakan exception.
 */
@Slf4j
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@Tag(name = "Users Management")
public class UserController {

    private final UserService userService;

    @GetMapping
    @PreAuthorize("hasAuthority('user:manage')")
    public ApiResponse<PageResponse<UserResponse>> list(
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String search,
            @ParameterObject @PageableDefault(size = 20, sort = "createdAt",
                    direction = Sort.Direction.DESC) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(userService.list(role, search, pageable),
                "Operation successful", http.getRequestURI());
    }

    @PostMapping
    @PreAuthorize("hasAuthority('user:manage')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<UserResponse> create(@Valid @RequestBody CreateUserRequest request,
                                            HttpServletRequest http) {
        return ApiResponse.created(userService.create(request),
                "User berhasil dibuat", http.getRequestURI());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('user:manage')")
    public ApiResponse<UserResponse> update(@PathVariable UUID id,
                                            @Valid @RequestBody UpdateUserRequest request,
                                            Authentication authentication,
                                            HttpServletRequest http) {
        return ApiResponse.ok(userService.update(id, request, selfId(authentication)),
                "User berhasil diubah", http.getRequestURI());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('user:manage')")
    public ApiResponse<Void> delete(@PathVariable UUID id, Authentication authentication,
                                    HttpServletRequest http) {
        userService.delete(id, selfId(authentication));
        return ApiResponse.ok(null, "User berhasil dihapus", http.getRequestURI());
    }

    /**
     * Reset password STAF (API_CONTRACT §4.1) — tanpa password lama; owner memang tidak
     * tahu password stafnya. Seluruh sesi staf itu dicabut. Mereset diri sendiri ditolak
     * 400: untuk itu ada {@code POST /auth/change-password}.
     */
    @PostMapping("/{id}/reset-password")
    @PreAuthorize("hasAuthority('user:manage')")
    public ApiResponse<Void> resetPassword(@PathVariable UUID id,
                                           @Valid @RequestBody ResetPasswordRequest request,
                                           Authentication authentication,
                                           HttpServletRequest http) {
        userService.resetPassword(id, request, selfId(authentication));
        return ApiResponse.ok(null, "Password berhasil di-reset", http.getRequestURI());
    }

    /** Subject JWT = UUID user (klaim {@code sub}) — dipakai guard self-delete/deactivate. */
    private static UUID selfId(Authentication authentication) {
        return UUID.fromString(authentication.getName());
    }
}
