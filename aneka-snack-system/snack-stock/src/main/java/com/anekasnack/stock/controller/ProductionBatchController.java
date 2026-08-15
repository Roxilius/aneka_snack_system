package com.anekasnack.stock.controller;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.stock.model.CreateProductionBatchRequest;
import com.anekasnack.stock.model.ProductionBatchResponse;
import com.anekasnack.stock.service.ProductionBatchService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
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

import java.time.LocalDate;
import java.util.UUID;

/**
 * Batch produksi (API_CONTRACT §5.1). POST dijaga {@code production_batch:create} +
 * idempotent; GET dijaga {@code stock:view}. Controller tipis: logic di service.
 *
 * <p>POST-nya dulu {@code stock:movement} — izin yang juga membuka
 * {@code POST /stock/movements}, yaitu mutasi manual tanpa dokumen. Batch produksi
 * menerbitkan dokumennya sendiri ({@code stock.production_batches} ber-{@code doc_no}),
 * jadi ia layak keluarga sendiri; menumpangkannya ke izin mutasi bebas berarti "boleh
 * mencatat produksi" diam-diam berarti "boleh mengarang saldo stok" (V003 §9.11).</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/production-batches")
@RequiredArgsConstructor
public class ProductionBatchController {

    private final ProductionBatchService productionBatchService;

    @PostMapping
    @PreAuthorize("hasAuthority('production_batch:create')")
    @Idempotent
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ProductionBatchResponse> create(@Valid @RequestBody CreateProductionBatchRequest request,
                                                       Authentication authentication,
                                                       HttpServletRequest http) {
        ProductionBatchResponse response = productionBatchService.create(
                request, UUID.fromString(authentication.getName()));
        return ApiResponse.created(response, "Batch produksi berhasil dibuat", http.getRequestURI());
    }

    @GetMapping
    @PreAuthorize("hasAuthority('stock:view')")
    public ApiResponse<PageResponse<ProductionBatchResponse>> list(
            @RequestParam(required = false) UUID productId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateTo,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable, HttpServletRequest http) {
        return ApiResponse.ok(productionBatchService.list(productId, dateFrom, dateTo, pageable),
                "Operation successful", http.getRequestURI());
    }
}
