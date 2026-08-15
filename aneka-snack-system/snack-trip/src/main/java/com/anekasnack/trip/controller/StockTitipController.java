package com.anekasnack.trip.controller;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.trip.entity.StockTitipStatus;
import com.anekasnack.trip.model.CreateTitipRequest;
import com.anekasnack.trip.model.StockTitipResponse;
import com.anekasnack.trip.model.TitipPickupRequest;
import com.anekasnack.trip.model.TitipPickupResponse;
import com.anekasnack.trip.service.TitipService;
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
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Titip barang (API_CONTRACT §6.4).
 *
 * <p>Path-nya {@code /api/stock/titips} meski kelasnya milik modul TRIP — path adalah
 * pengelompokan bagi klien ("ini urusan stok di lapangan"), bukan pernyataan tentang
 * modul mana yang memilikinya. Tabelnya memang {@code trip.stock_titips}.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/stock")
@RequiredArgsConstructor
public class StockTitipController {

    private final TitipService titipService;

    /** Idempotent: dijalankan sales offline-first lewat outbox mobile. */
    @PostMapping("/titips")
    @PreAuthorize("hasAuthority('titip:create')")
    @Idempotent
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<StockTitipResponse> create(@Valid @RequestBody CreateTitipRequest request,
                                                  Authentication authentication,
                                                  HttpServletRequest http) {
        return ApiResponse.created(
                titipService.create(request, UUID.fromString(authentication.getName())),
                "Barang berhasil dititipkan", http.getRequestURI());
    }

    /** Idempotent dengan alasan yang sama; pengiriman ulang tidak boleh menaikkan pickedQty dua kali. */
    @PostMapping("/titip-pickups")
    @PreAuthorize("hasAuthority('titip:pickup')")
    @Idempotent
    public ApiResponse<TitipPickupResponse> pickup(@Valid @RequestBody TitipPickupRequest request,
                                                   Authentication authentication,
                                                   HttpServletRequest http) {
        return ApiResponse.ok(
                titipService.pickup(request, UUID.fromString(authentication.getName())),
                "Barang titipan berhasil diambil", http.getRequestURI());
    }

    @GetMapping("/titips")
    @PreAuthorize("hasAuthority('titip:read')")
    public ApiResponse<PageResponse<StockTitipResponse>> list(
            @RequestParam(required = false) UUID tripId,
            @RequestParam(required = false) StockTitipStatus status,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(titipService.list(tripId, status, pageable),
                "Operation successful", http.getRequestURI());
    }
}
