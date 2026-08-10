package com.anekasnack.master.controller;

import com.anekasnack.master.model.AssignRouteOutletsRequest;
import com.anekasnack.master.model.RouteRequest;
import com.anekasnack.master.model.RouteResponse;
import com.anekasnack.master.service.RouteService;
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
 * Endpoint rute kunjungan (API_CONTRACT §4.7), dijaga izin route:*
 * (ter-seed V002) agar delegasi ke role lain cukup lewat data.
 * assign-sales TIDAK di sini — relasi route↔sales milik domain trip.
 */
@Slf4j
@RestController
@RequestMapping("/api/routes")
@RequiredArgsConstructor
public class RouteController {

    private final RouteService routeService;

    /**
     * Daftar rute. {@code ?outletId=} menyaring ke rute yang MEMUAT outlet itu —
     * sumber kartu "Masuk rute" pada halaman detail outlet (§4.5); {@code ?search=}
     * menyaring berdasarkan nama — sumber kotak cari di daftar Rute.
     *
     * <p>Keduanya disaring di server, bukan dengan menarik seluruh rute lalu memfilter
     * di klien: daftar di klien hanya memuat satu halaman, sehingga rute yang dicari
     * bisa saja tidak ikut termuat — untuk {@code outletId} kartunya diam-diam berbunyi
     * "tidak masuk rute", untuk {@code search} hasilnya terbaca "tidak ada rute".</p>
     *
     * <p>{@code search} sengaja diabaikan saat {@code outletId} dipakai: jalur itu
     * menjawab pertanyaan yang berbeda ("outlet ini masuk rute mana"), dan menerima
     * parameter yang tidak dipakai hanya membuat pemanggil mengira filternya bekerja.</p>
     */
    @GetMapping
    @PreAuthorize("hasAuthority('route:read')")
    public ApiResponse<PageResponse<RouteResponse>> list(
            @RequestParam(required = false) UUID outletId,
            @RequestParam(required = false) String search,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable, HttpServletRequest http) {
        PageResponse<RouteResponse> page = outletId == null
                ? routeService.list(search, pageable)
                : routeService.listByOutlet(outletId, pageable);
        return ApiResponse.ok(page, "Operation successful", http.getRequestURI());
    }

    /**
     * Satu rute + SELURUH susunan outletnya — sumber halaman penyusun urutan kunjungan
     * (`/owner/routes/{id}`). Ada karena daftar sebelumnya satu-satunya jalan membaca
     * rute; padanannya sudah lebih dulu ada di OutletController & PriceCodeController.
     */
    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('route:read')")
    public ApiResponse<RouteResponse> get(@PathVariable UUID id, HttpServletRequest http) {
        return ApiResponse.ok(routeService.get(id), "Operation successful", http.getRequestURI());
    }

    @PostMapping
    @PreAuthorize("hasAuthority('route:create')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<RouteResponse> create(@Valid @RequestBody RouteRequest request,
                                             HttpServletRequest http) {
        return ApiResponse.created(routeService.create(request),
                "Route berhasil dibuat", http.getRequestURI());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('route:update')")
    public ApiResponse<RouteResponse> update(@PathVariable UUID id,
                                             @Valid @RequestBody RouteRequest request,
                                             HttpServletRequest http) {
        return ApiResponse.ok(routeService.update(id, request),
                "Route berhasil diubah", http.getRequestURI());
    }

    /**
     * Replace seluruh susunan outlet route (idempotent). Daftar KOSONG sah — artinya
     * "keluarkan seluruh outlet dari rute ini" (lihat AssignRouteOutletsRequest).
     */
    @PostMapping("/{id}/outlets")
    @PreAuthorize("hasAuthority('route:update')")
    public ApiResponse<RouteResponse> assignOutlets(@PathVariable UUID id,
                                                    @Valid @RequestBody AssignRouteOutletsRequest request,
                                                    HttpServletRequest http) {
        return ApiResponse.ok(routeService.assignOutlets(id, request),
                "Susunan outlet route berhasil disimpan", http.getRequestURI());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('route:delete')")
    public ApiResponse<Void> delete(@PathVariable UUID id, HttpServletRequest http) {
        routeService.delete(id);
        return ApiResponse.ok(null, "Route berhasil dihapus", http.getRequestURI());
    }
}
