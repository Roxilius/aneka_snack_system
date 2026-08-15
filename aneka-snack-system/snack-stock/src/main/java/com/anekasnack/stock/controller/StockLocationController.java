package com.anekasnack.stock.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.model.StockLocationResponse;
import com.anekasnack.stock.service.StockLocationService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Daftar lokasi stok (API_CONTRACT §5.5), dijaga {@code stock:view}.
 *
 * <p>Ada karena {@code POST /trips} mewajibkan {@code vanLocationId} sementara tidak satu
 * pun endpoint di sistem ini pernah memajang daftar lokasi — form "Buat trip" secara
 * harfiah tidak bisa diselesaikan tanpanya, dan lubang itu tidak tercatat di dokumen mana
 * pun sebelum modul trip digarap.</p>
 *
 * <p>{@code stock:view}, bukan {@code stock:movement}: membaca daftar van bukan
 * kemampuan mengubah stok, dan sales memang memilikinya (V003 §9.10).</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/stock/locations")
@RequiredArgsConstructor
public class StockLocationController {

    private final StockLocationService stockLocationService;

    @GetMapping
    @PreAuthorize("hasAuthority('stock:view')")
    public ApiResponse<List<StockLocationResponse>> list(
            @RequestParam(required = false) StockLocationType type,
            @RequestParam(required = false) Boolean isActive,
            HttpServletRequest http) {
        return ApiResponse.ok(stockLocationService.list(type, isActive),
                "Operation successful", http.getRequestURI());
    }
}
