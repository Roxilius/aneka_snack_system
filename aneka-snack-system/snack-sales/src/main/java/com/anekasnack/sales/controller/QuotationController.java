package com.anekasnack.sales.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.model.QuotationResponse;
import com.anekasnack.sales.service.QuotationQueryService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Quotation (Stock In Slip) — sisi BACA, dibuka 14 Agu 2026 (API_CONTRACT §8.1).
 *
 * <p>Dijaga {@code invoice:read}, bukan izin baru: quotation dan invoice adalah dua sisi
 * dokumen penjualan yang sama, dan memisahkan izinnya berarti ada peran yang boleh melihat
 * tagihannya tapi tidak barang yang ditagihkan.</p>
 */
@RestController
@RequestMapping("/api/quotations")
@RequiredArgsConstructor
public class QuotationController {

    private final QuotationQueryService quotationQueryService;

    /**
     * {@code activityId} ATAU {@code tripId}, salah satu wajib — pola lingkup yang sama
     * dengan {@code /invoices} dan {@code /activities}.
     *
     * <p>Responsnya membawa {@code invoice} (ringkasan invoice yang lahir darinya),
     * sehingga rantai `activity → quotation → invoice` bisa ditelusuri dalam satu
     * permintaan. Ringkasan itu TANPA item; yang membutuhkan barisnya memanggil
     * {@code /invoices?activityId=…}.</p>
     */
    @GetMapping
    @PreAuthorize("hasAuthority('invoice:read')")
    public ApiResponse<PageResponse<QuotationResponse>> listQuotations(
            @RequestParam(required = false) UUID activityId,
            @RequestParam(required = false) UUID tripId,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(quotationQueryService.listQuotations(activityId, tripId, pageable),
                "Operation successful", http.getRequestURI());
    }
}
