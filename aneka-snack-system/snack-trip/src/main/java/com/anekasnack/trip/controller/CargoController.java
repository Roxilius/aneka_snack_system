package com.anekasnack.trip.controller;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.trip.entity.CargoShipmentStatus;
import com.anekasnack.trip.model.CargoPickupRequest;
import com.anekasnack.trip.model.CargoPickupResponse;
import com.anekasnack.trip.model.CargoShipmentResponse;
import com.anekasnack.trip.model.CreateCargoShipmentRequest;
import com.anekasnack.trip.service.CargoService;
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
 * Cargo (API_CONTRACT §6.2).
 *
 * <p>Tiga izin berbeda untuk tiga pelaku berbeda: gudang MENGIRIM ({@code cargo:create}),
 * sales MENGAMBIL ({@code cargo:pickup}), keduanya MEMBACA ({@code cargo:read}).
 * Pembagiannya sama dengan {@code topup:create} vs {@code topup:fulfill} — yang mengajukan
 * dan yang mengerjakan dipisah.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/cargo/shipments")
@RequiredArgsConstructor
public class CargoController {

    private final CargoService cargoService;

    @PostMapping
    @PreAuthorize("hasAuthority('cargo:create')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CargoShipmentResponse> create(
            @Valid @RequestBody CreateCargoShipmentRequest request,
            Authentication authentication, HttpServletRequest http) {
        return ApiResponse.created(
                cargoService.createShipment(request, UUID.fromString(authentication.getName())),
                "Kiriman cargo berhasil dibuat", http.getRequestURI());
    }

    /**
     * Idempotent: dijalankan sales di loket lewat jaringan seluler yang mudah putus, dan
     * pengiriman ulang tanpa penjaga akan memindahkan stok transit → van dua kali.
     */
    @PostMapping("/{id}/pickup")
    @PreAuthorize("hasAuthority('cargo:pickup')")
    @Idempotent
    public ApiResponse<CargoPickupResponse> pickup(@PathVariable UUID id,
                                                   @Valid @RequestBody CargoPickupRequest request,
                                                   Authentication authentication,
                                                   HttpServletRequest http) {
        return ApiResponse.ok(
                cargoService.pickup(id, request, UUID.fromString(authentication.getName())),
                "Cargo berhasil diambil", http.getRequestURI());
    }

    @GetMapping
    @PreAuthorize("hasAuthority('cargo:read')")
    public ApiResponse<PageResponse<CargoShipmentResponse>> list(
            @RequestParam(required = false) UUID tripId,
            @RequestParam(required = false) CargoShipmentStatus status,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(cargoService.list(tripId, status, pageable),
                "Operation successful", http.getRequestURI());
    }
}
