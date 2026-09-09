package com.anekasnack.reporting.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.reporting.model.BulkUpdateSettingsRequest;
import com.anekasnack.reporting.model.SystemSettingResponse;
import com.anekasnack.reporting.model.UpdateSettingRequest;
import com.anekasnack.reporting.service.SystemSettingService;
import com.anekasnack.common.event.AuditActor;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Pengaturan global UMKM (UC-O-25, FR-SET-01..02), dijaga izin {@code settings:read}
 * untuk baca dan {@code settings:manage} untuk ubah.
 *
 * <p>Tidak ada {@code GET /{key}}: layar memuat seluruh baris sekaligus, dan endpoint
 * tanpa pemanggil tetap menuntut dokumentasi, otorisasi, dan perawatan.
 *
 * <p>Tanpa {@code @Idempotent}: PUT sudah idempoten menurut definisinya, dan no-op guard
 * di service membuat pengiriman ulang tidak melahirkan baris audit kedua.
 */
@Slf4j
@RestController
@RequestMapping("/api/system-settings")
@RequiredArgsConstructor
public class SystemSettingController {

    private final SystemSettingService systemSettingService;

    @GetMapping
    @PreAuthorize("hasAuthority('settings:read')")
    public ApiResponse<List<SystemSettingResponse>> list(
            @RequestParam(required = false) String category,
            HttpServletRequest http) {
        return ApiResponse.ok(systemSettingService.list(category),
                "Operation successful", http.getRequestURI());
    }

    @PutMapping("/{key}")
    @PreAuthorize("hasAuthority('settings:manage')")
    public ApiResponse<SystemSettingResponse> update(
            @PathVariable String key,
            @Valid @RequestBody UpdateSettingRequest request,
            Authentication authentication,
            HttpServletRequest http) {
        // Pelaku SELALU dari token, tidak pernah dari body — jejak audit yang bisa
        // ditulisi pengirimnya sendiri bukan jejak audit.
        AuditActor ctx = AuditActor.from(authentication, http);
        return ApiResponse.ok(systemSettingService.update(key, request.value(), ctx),
                "Pengaturan tersimpan", http.getRequestURI());
    }

    /**
     * Simpan sekelompok pengaturan sekaligus — jalur yang dipakai layar Pengaturan.
     *
     * <p>Ada di samping PUT per-kunci, bukan menggantikannya: satu tombol Simpan yang
     * menembakkan belasan permintaan bisa berhasil separuh, dan form yang dimuat ulang
     * tidak menunjukkan mana yang gagal.
     */
    @PutMapping
    @PreAuthorize("hasAuthority('settings:manage')")
    public ApiResponse<List<SystemSettingResponse>> updateAll(
            @Valid @RequestBody BulkUpdateSettingsRequest request,
            Authentication authentication,
            HttpServletRequest http) {
        AuditActor ctx = AuditActor.from(authentication, http);
        return ApiResponse.ok(systemSettingService.updateAll(request.settings(), ctx),
                "Pengaturan tersimpan", http.getRequestURI());
    }
}
