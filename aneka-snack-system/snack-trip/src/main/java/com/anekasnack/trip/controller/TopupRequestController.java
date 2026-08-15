package com.anekasnack.trip.controller;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.trip.entity.TopupRequestStatus;
import com.anekasnack.trip.model.CreateTopupRequest;
import com.anekasnack.trip.model.RejectTopupRequest;
import com.anekasnack.trip.model.TopupRequestResponse;
import com.anekasnack.trip.service.TopupService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Permintaan top-up (API_CONTRACT §6.3).
 *
 * <p><b>Tidak ada endpoint "penuhi".</b> Pemenuhan adalah {@code POST /cargo/shipments}
 * yang menyebut {@code topupRequestId}; statusnya bergerak sendiri. Endpoint "Penuhi"
 * yang tidak menerbitkan cargo hanya mengubah status tanpa memindahkan barang — status
 * yang berbohong (UC-W-13 Alt-A). Yang punya endpoint sendiri hanya <b>Tolak</b>.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/topup-requests")
@RequiredArgsConstructor
public class TopupRequestController {

    private final TopupService topupService;

    /** Idempotent: diajukan sales dari lapangan, sering lewat jaringan yang putus-sambung. */
    @PostMapping
    @PreAuthorize("hasAuthority('topup:create')")
    @Idempotent
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<TopupRequestResponse> create(@Valid @RequestBody CreateTopupRequest request,
                                                    Authentication authentication,
                                                    HttpServletRequest http) {
        return ApiResponse.created(
                topupService.create(request, UUID.fromString(authentication.getName())),
                "Permintaan top-up berhasil diajukan", http.getRequestURI());
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasAuthority('topup:fulfill')")
    public ApiResponse<TopupRequestResponse> reject(@PathVariable UUID id,
                                                    @Valid @RequestBody RejectTopupRequest request,
                                                    Authentication authentication,
                                                    HttpServletRequest http) {
        return ApiResponse.ok(
                topupService.reject(id, request, UUID.fromString(authentication.getName())),
                "Permintaan top-up ditolak", http.getRequestURI());
    }

    @GetMapping
    @PreAuthorize("hasAuthority('topup:read')")
    public ApiResponse<PageResponse<TopupRequestResponse>> list(
            @RequestParam(required = false) UUID tripId,
            @RequestParam(required = false) TopupRequestStatus status,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(topupService.list(tripId, status, pageable),
                "Operation successful", http.getRequestURI());
    }
}
