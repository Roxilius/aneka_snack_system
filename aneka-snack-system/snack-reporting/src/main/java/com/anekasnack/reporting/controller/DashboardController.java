package com.anekasnack.reporting.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.reporting.model.OwnerDashboardResponse;
import com.anekasnack.reporting.model.WarehouseDashboardResponse;
import com.anekasnack.reporting.service.DashboardService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Dashboard ringkasan (API_CONTRACT §14.1–§14.2).
 *
 * <p>Dua izin BERBEDA, bukan satu izin "dashboard": owner dan gudang melihat angka yang
 * berbeda kepentingannya, dan staf gudang tidak berhak membaca omzet maupun piutang.
 * Keduanya sudah ada di seed sejak V003 — tidak perlu migration.</p>
 *
 * <p>{@code /dashboard/sales} (§14.3) sengaja belum ada di sini: DTO-nya sudah lengkap,
 * tapi ia butuh identitas sales yang sedang login dan konsumennya (aplikasi mobile) belum
 * digarap. Endpoint tanpa pemakai adalah kode yang tidak pernah dibuktikan benar.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    /**
     * {@code period} sengaja TIDAK divalidasi menjadi 400. Nilai tak dikenal jatuh ke
     * jendela baku {@code month}, alasan yang sama dengan {@code ForecastController}:
     * ini layar ringkasan, dan gagal total karena satu kata di URL lebih merugikan
     * daripada memakai jendela baku.
     */
    @GetMapping("/owner")
    @PreAuthorize("hasAuthority('dashboard:view_owner')")
    public ApiResponse<OwnerDashboardResponse> owner(
            @RequestParam(required = false, defaultValue = "month") String period,
            HttpServletRequest http) {
        return ApiResponse.ok(dashboardService.owner(period),
                "Operation successful", http.getRequestURI());
    }

    /** Tanpa {@code ?period=}: gudang selalu bercerita tentang keadaan SEKARANG. */
    @GetMapping("/warehouse")
    @PreAuthorize("hasAuthority('dashboard:view_warehouse')")
    public ApiResponse<WarehouseDashboardResponse> warehouse(HttpServletRequest http) {
        return ApiResponse.ok(dashboardService.warehouse(),
                "Operation successful", http.getRequestURI());
    }
}
