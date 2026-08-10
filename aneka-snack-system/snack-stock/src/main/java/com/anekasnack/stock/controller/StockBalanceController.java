package com.anekasnack.stock.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.model.LowStockItemResponse;
import com.anekasnack.stock.model.StockBalanceResponse;
import com.anekasnack.stock.model.StockSummaryResponse;
import com.anekasnack.stock.service.StockBalanceService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/** Saldo stok & low-stock (API_CONTRACT §5.3). GET dijaga stock:view. */
@Slf4j
@RestController
@RequestMapping("/api/stock/balances")
@RequiredArgsConstructor
public class StockBalanceController {

    private final StockBalanceService stockBalanceService;

    @GetMapping
    @PreAuthorize("hasAuthority('stock:view')")
    public ApiResponse<PageResponse<StockBalanceResponse>> list(
            @RequestParam(required = false) UUID locationId,
            @RequestParam(required = false) UUID productId,
            @RequestParam(required = false) StockCondition condition,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable, HttpServletRequest http) {
        return ApiResponse.ok(stockBalanceService.list(locationId, productId, condition, pageable),
                "Operation successful", http.getRequestURI());
    }

    /**
      * Total layak jual (GOOD+OBBF) vs rusak untuk satu produk. Ada supaya layar tidak
      * perlu menjumlahkan sendiri baris /stock/balances — penjumlahan di klien mudah
      * menyimpang begitu satu layar lupa mengecualikan SPOILED.
      */
    @GetMapping("/summary")
    @PreAuthorize("hasAuthority('stock:view')")
    public ApiResponse<StockSummaryResponse> summary(@RequestParam UUID productId,
                                                     HttpServletRequest http) {
        return ApiResponse.ok(stockBalanceService.summary(productId),
                "Operation successful", http.getRequestURI());
    }

    @GetMapping("/low-stock")
    @PreAuthorize("hasAuthority('stock:view')")
    public ApiResponse<List<LowStockItemResponse>> lowStock(HttpServletRequest http) {
        return ApiResponse.ok(stockBalanceService.lowStock(),
                "Operation successful", http.getRequestURI());
    }
}
