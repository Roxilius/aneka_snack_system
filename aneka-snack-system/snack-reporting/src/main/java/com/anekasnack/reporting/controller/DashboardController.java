package com.anekasnack.reporting.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.reporting.model.OwnerDashboardResponse;
import com.anekasnack.reporting.model.SalesDashboardResponse;
import com.anekasnack.reporting.model.WarehouseDashboardResponse;
import com.anekasnack.reporting.service.DashboardService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Dashboard ringkasan (API_CONTRACT §14.1–§14.3).
 *
 * <p>Tiga izin BERBEDA, bukan satu izin "dashboard": owner, gudang, dan sales melihat
 * angka yang berbeda kepentingannya — staf gudang tidak berhak membaca omzet maupun
 * piutang, dan sales hanya berhak membaca capaiannya sendiri. Ketiganya sudah ada di seed
 * sejak V003 — tidak perlu migration.</p>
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

    /**
     * Dashboard sales — POTRET trip yang sedang DIJALANI pemilik token (§14.3, UC-S-04).
     *
     * <p><b>Identitas sales diambil dari token, dan TIDAK PERNAH dari parameter</b> — pola
     * yang sama persis dengan {@code GET /trips/current}. Ini bukan penjagaan tambahan
     * melainkan BENTUK: tanpa parameter yang bisa diisi, seorang sales secara konstruksi
     * mustahil menanyakan capaian, piutang, dan daftar pelanggan sales lain. Menambahkan
     * {@code ?salesUserId=} akan membuka kebocoran itu tanpa butuh satu pun bug.</p>
     *
     * <p><b>Endpoint ini TIDAK menerima satu pun query parameter</b> — {@code ?period=}
     * dihapus 19 Agu 2026 (keputusan owner proyek), berbeda dari {@link #owner}. Angka di
     * layar ini berlingkup TRIP, bukan periode, dan pemilih periode di atasnya membuat
     * seluruhnya terbaca sebagai laporan. Bila {@code ?period=} lama masih dikirim klien,
     * ia diabaikan diam-diam (Spring tidak menolak parameter yang tak dideklarasikan) —
     * dan itu memang perilaku yang diinginkan: aplikasi versi lama tetap mendapat dashboard
     * yang benar, bukan 400 di layar pertamanya.</p>
     *
     * <p>Izinnya {@code dashboard:view_sales}, TERSENDIRI. Sengaja bukan
     * {@code dashboard:view_owner}: yang di sana membawa omzet, piutang, dan kas SELURUH
     * perusahaan, sedangkan yang di sini hanya milik satu orang. Satu izin untuk keduanya
     * berarti memberi seorang sales akses ke angka perusahaan hanya supaya ia bisa melihat
     * angkanya sendiri.</p>
     *
     * <p>Sales yang sedang tidak bertrip tetap dibalas 200 dengan {@code activeTrip: null},
     * bukan 404 — keadaan normal setiap pergantian trip, dan menjadikannya kesalahan
     * memaksa aplikasi memperlakukan hari biasa sebagai kegagalan.</p>
     */
    @GetMapping("/sales")
    @PreAuthorize("hasAuthority('dashboard:view_sales')")
    public ApiResponse<SalesDashboardResponse> sales(
            Authentication authentication,
            HttpServletRequest http) {
        return ApiResponse.ok(
                dashboardService.sales(UUID.fromString(authentication.getName())),
                "Operation successful", http.getRequestURI());
    }
}
