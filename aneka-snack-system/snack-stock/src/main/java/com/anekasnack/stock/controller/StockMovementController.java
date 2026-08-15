package com.anekasnack.stock.controller;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.model.CreateStockMovementRequest;
import com.anekasnack.stock.model.StockMovementResponse;
import com.anekasnack.stock.service.StockMovementService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Movement manual/transfer/adjustment (API_CONTRACT §5.2). POST dijaga
 * stock:movement + idempotent; GET dijaga stock:view.
 *
 * <p><b>Daftar baku terurut TERBARU DULU.</b> Sebelum 13 Agu 2026 {@code @PageableDefault}
 * tak menyebut sort sama sekali, sehingga urutannya apa adanya dari database — dan
 * riwayat yang tidak terurut waktu praktis tidak bisa dibaca: baris yang baru saja
 * dicatat muncul di tengah halaman ketiga. Urutan yang sama sudah dipakai
 * {@code StockDashboardClientImpl.recentMovements}; menaruhnya di baku controller
 * membuat SETIAP pemakai mendapatkannya, bukan hanya yang ingat mengirim
 * {@code ?sort=}.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/stock/movements")
@RequiredArgsConstructor
public class StockMovementController {

    private final StockMovementService stockMovementService;

    @PostMapping
    @PreAuthorize("hasAuthority('stock:movement')")
    @Idempotent
    public ApiResponse<StockMovementResponse> create(@Valid @RequestBody CreateStockMovementRequest request,
                                                     Authentication authentication,
                                                     HttpServletRequest http) {
        StockMovementResponse response = stockMovementService.createManual(
                request, UUID.fromString(authentication.getName()));
        return ApiResponse.ok(response, "Stock movement berhasil dicatat", http.getRequestURI());
    }

    @GetMapping
    @PreAuthorize("hasAuthority('stock:view')")
    public ApiResponse<PageResponse<StockMovementResponse>> list(
            @RequestParam(required = false) UUID productId,
            @RequestParam(required = false) UUID locationId,
            @RequestParam(required = false) StockMovementRef refType,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateTo,
            @ParameterObject
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable, HttpServletRequest http) {
        return ApiResponse.ok(
                stockMovementService.list(productId, locationId, refType, dateFrom, dateTo, pageable),
                "Operation successful", http.getRequestURI());
    }
}
