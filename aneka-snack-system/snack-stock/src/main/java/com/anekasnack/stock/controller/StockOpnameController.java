package com.anekasnack.stock.controller;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.stock.model.CreateStockOpnameRequest;
import com.anekasnack.stock.model.StockOpnameResponse;
import com.anekasnack.stock.service.StockOpnameService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Stock opname (API_CONTRACT §5.4). POST dijaga stock:opname + idempotent;
 * GET dijaga stock:view.
 */
@Slf4j
@RestController
@RequestMapping("/api/stock/opnames")
@RequiredArgsConstructor
public class StockOpnameController {

    private final StockOpnameService stockOpnameService;

    @PostMapping
    @PreAuthorize("hasAuthority('stock:opname')")
    @Idempotent
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<StockOpnameResponse> create(@Valid @RequestBody CreateStockOpnameRequest request,
                                                   Authentication authentication,
                                                   HttpServletRequest http) {
        StockOpnameResponse response = stockOpnameService.create(
                request, UUID.fromString(authentication.getName()));
        return ApiResponse.created(response, "Stock opname berhasil dicatat", http.getRequestURI());
    }

    @GetMapping
    @PreAuthorize("hasAuthority('stock:view')")
    public ApiResponse<PageResponse<StockOpnameResponse>> list(
            @ParameterObject @PageableDefault(size = 20) Pageable pageable, HttpServletRequest http) {
        return ApiResponse.ok(stockOpnameService.list(pageable),
                "Operation successful", http.getRequestURI());
    }
}
