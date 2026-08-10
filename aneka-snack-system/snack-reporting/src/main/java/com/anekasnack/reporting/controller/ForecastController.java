package com.anekasnack.reporting.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.reporting.model.ForecastProductResponse;
import com.anekasnack.reporting.service.ForecastService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Set;
import java.util.UUID;

/** Forecast kebutuhan produksi (API_CONTRACT §14.4), dijaga izin forecast:view. */
@Slf4j
@RestController
@RequestMapping("/api/forecast")
@RequiredArgsConstructor
public class ForecastController {

    /** Jendela yang didukung kontrak; nilai lain jatuh ke 30 hari. */
    private static final Set<Integer> ALLOWED_PERIODS = Set.of(30, 60, 90);
    private static final int DEFAULT_PERIOD = 30;

    private final ForecastService forecastService;

    /**
     * Balasannya List polos, bukan PageResponse — mengikuti bentuk yang sudah dipakai
     * {@code /stock/balances/low-stock} untuk daftar berukuran katalog.
     *
     * <p>{@code period} tak dikenal dijatuhkan ke 30 hari alih-alih ditolak 400: ini
     * layar ringkasan, dan gagal total karena satu angka di URL lebih merugikan daripada
     * menampilkan jendela baku.</p>
     */
    @GetMapping("/products")
    @PreAuthorize("hasAuthority('forecast:view')")
    public ApiResponse<List<ForecastProductResponse>> products(
            @RequestParam(required = false, defaultValue = "30") int period,
            @RequestParam(required = false) UUID productId,
            HttpServletRequest http) {
        int window = ALLOWED_PERIODS.contains(period) ? period : DEFAULT_PERIOD;
        return ApiResponse.ok(forecastService.forecastProducts(window, productId),
                "Operation successful", http.getRequestURI());
    }
}
