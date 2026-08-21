package com.anekasnack.reporting.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.reporting.model.SalesPerformanceDetailResponse;
import com.anekasnack.reporting.model.SalesPerformanceListResponse;
import com.anekasnack.reporting.service.PerformanceService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Performance per sales (API_CONTRACT §14.5, UC-O-23).
 *
 * <p>Dijaga {@code performance:view}, izin TERSENDIRI — bukan menumpang
 * {@code dashboard:view_owner}. Dashboard menjawab "bagaimana perusahaan", layar ini
 * menilai ORANG per orang: siapa yang boleh membaca yang satu tidak otomatis berhak
 * membaca yang lain, dan menyatukan izinnya menghapus kemungkinan memisahkannya kelak
 * tanpa mengubah kode.</p>
 *
 * <p>Keduanya memakai izin yang SAMA: drill-down hanya memperbesar baris yang sudah
 * terlihat di daftarnya, jadi izin kedua di sana cuma akan menghasilkan tautan yang pasti
 * ditolak.</p>
 */
@RestController
@RequestMapping("/api/performance")
@RequiredArgsConstructor
public class PerformanceController {

    private final PerformanceService performanceService;

    /**
     * Daftar seluruh sales aktif + rekapnya dalam amplop yang sama.
     *
     * <p>{@code period}, {@code sortBy}, dan {@code order} sengaja TIDAK divalidasi menjadi
     * 400 — nilai tak dikenal jatuh ke bakunya di service, alasan yang sama dengan
     * {@code DashboardController.owner}: menggagalkan seluruh laporan karena satu kata di
     * URL lebih merugikan daripada memakai jendela baku. Yang MENOLAK hanya rentang custom
     * terbalik, dan penolakannya lahir di {@code PerformancePeriodRange}, bukan di sini.</p>
     *
     * <p>{@code dateFrom}/{@code dateTo} berupa {@link LocalDate} ber-{@code @DateTimeFormat}
     * ISO, bukan String: tanggal yang salah bentuk harus ditolak Spring sebagai 400 di
     * gerbang — lolos ke service lalu diam-diam diabaikan akan terbaca di layar sebagai
     * saringan yang bekerja padahal tidak.</p>
     */
    @GetMapping("/sales")
    @PreAuthorize("hasAuthority('performance:view')")
    public ApiResponse<SalesPerformanceListResponse> listSales(
            @RequestParam(required = false, defaultValue = "month") String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate dateTo,
            @RequestParam(required = false, defaultValue = "totalSales") String sortBy,
            @RequestParam(required = false, defaultValue = "desc") String order,
            HttpServletRequest http) {
        return ApiResponse.ok(
                performanceService.listSalesPerformance(period, dateFrom, dateTo, sortBy, order),
                "Operation successful", http.getRequestURI());
    }

    /**
     * Drill-down satu sales — KPI, daftar trip, dan tiga daftar dokumen.
     *
     * <p>Tanpa {@code sortBy}/{@code order}: urutan tiap daftar di sini sudah ditetapkan
     * kontraknya (trip terbaru dulu, dokumen terbaru dulu), dan membuka urutannya berarti
     * "20 terbaru" bisa berarti dua puluh yang paling lama.</p>
     *
     * <p>{@code userId} yang bukan sales AKTIF menjadi 404 dari service — lihat javadoc
     * {@code PerformanceService.salesPerformanceDetail}.</p>
     */
    @GetMapping("/sales/{userId}")
    @PreAuthorize("hasAuthority('performance:view')")
    public ApiResponse<SalesPerformanceDetailResponse> salesDetail(
            @PathVariable UUID userId,
            @RequestParam(required = false, defaultValue = "month") String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate dateTo,
            HttpServletRequest http) {
        return ApiResponse.ok(
                performanceService.salesPerformanceDetail(userId, period, dateFrom, dateTo),
                "Operation successful", http.getRequestURI());
    }
}
