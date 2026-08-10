package com.anekasnack.master.controller;

import com.anekasnack.master.entity.OutletStatus;
import com.anekasnack.master.model.ApproveOutletRequest;
import com.anekasnack.master.model.OutletRequest;
import com.anekasnack.master.model.OutletResponse;
import com.anekasnack.master.service.OutletService;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springdoc.core.annotations.ParameterObject;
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
 * Endpoint outlet (API_CONTRACT §4.5). Status outlet baru ditentukan role
 * pembuat: OWNER → ACTIVE, selain itu → PENDING_APPROVAL (FR-MD-04).
 */
@Slf4j
@RestController
@RequestMapping("/api/outlets")
@RequiredArgsConstructor
public class OutletController {

    private static final String ROLE_OWNER = "ROLE_OWNER";

    private final OutletService outletService;

    @GetMapping
    @PreAuthorize("hasAuthority('outlet:read')")
    public ApiResponse<PageResponse<OutletResponse>> list(
            @RequestParam(required = false) OutletStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) UUID provinceId,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable, HttpServletRequest http) {
        return ApiResponse.ok(outletService.list(status, search, provinceId, pageable),
                "Operation successful", http.getRequestURI());
    }

    /** Dideklarasikan sebelum pola /{id} agar tidak tertelan path variable. */
    @GetMapping("/pending-approval")
    @PreAuthorize("hasAuthority('outlet:approve')")
    public ApiResponse<PageResponse<OutletResponse>> pendingApproval(
            @ParameterObject @PageableDefault(size = 20) Pageable pageable, HttpServletRequest http) {
        return ApiResponse.ok(outletService.pendingApproval(pageable),
                "Operation successful", http.getRequestURI());
    }

    /** Satu outlet — sumber halaman detail `/owner/outlets/{id}` (§4.5). */
    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('outlet:read')")
    public ApiResponse<OutletResponse> get(@PathVariable UUID id, HttpServletRequest http) {
        return ApiResponse.ok(outletService.get(id), "Operation successful",
                http.getRequestURI());
    }

    @PostMapping
    @PreAuthorize("hasAuthority('outlet:create')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<OutletResponse> create(@Valid @RequestBody OutletRequest request,
                                              Authentication authentication,
                                              HttpServletRequest http) {
        UUID userId = UUID.fromString(authentication.getName());
        boolean isOwner = authentication.getAuthorities().stream()
                .anyMatch(a -> ROLE_OWNER.equals(a.getAuthority()));
        return ApiResponse.created(outletService.create(request, userId, isOwner),
                "Outlet berhasil dibuat", http.getRequestURI());
    }

    /** Body opsional; {@code notes} disimpan ke approval_notes (API_CONTRACT §4.5). */
    @PostMapping("/{id}/approve")
    @PreAuthorize("hasAuthority('outlet:approve')")
    public ApiResponse<OutletResponse> approve(@PathVariable UUID id,
                                               @RequestBody(required = false) ApproveOutletRequest request,
                                               Authentication authentication,
                                               HttpServletRequest http) {
        UUID approverUserId = UUID.fromString(authentication.getName());
        String notes = request == null ? null : request.notes();
        return ApiResponse.ok(outletService.approve(id, approverUserId, notes),
                "Outlet berhasil di-approve", http.getRequestURI());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('outlet:update')")
    public ApiResponse<OutletResponse> update(@PathVariable UUID id,
                                              @Valid @RequestBody OutletRequest request,
                                              HttpServletRequest http) {
        return ApiResponse.ok(outletService.update(id, request),
                "Outlet berhasil diubah", http.getRequestURI());
    }
 
    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('outlet:delete')")
    public ApiResponse<Void> delete(@PathVariable UUID id, HttpServletRequest http) {
        outletService.delete(id);
        return ApiResponse.ok(null, "Outlet berhasil dihapus", http.getRequestURI());
    }
}
