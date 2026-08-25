package com.anekasnack.sales.controller;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.model.CreateQuotationRequest;
import com.anekasnack.sales.model.QuotationResponse;
import com.anekasnack.sales.service.QuotationQueryService;
import com.anekasnack.sales.service.QuotationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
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
    private final QuotationService quotationService;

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
            @RequestParam(required = false) UUID outletId,
            @RequestParam(required = false) Boolean isReturned,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(
                quotationQueryService.listQuotations(activityId, tripId, outletId, isReturned,
                        pageable),
                "Operation successful", http.getRequestURI());
    }

    /**
     * Terbitkan stock in slip (§8.1) — konsinyasi atau direct sale.
     *
     * <p>Izinnya {@code quotation:create}, BUKAN {@code invoice:read} yang menjaga
     * daftarnya: mengeluarkan barang dari van dan membaca dokumennya bukan wewenang yang
     * sama.</p>
     */
    @PostMapping
    @Idempotent
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('quotation:create')")
    public ApiResponse<QuotationResponse> create(
            @Valid @RequestBody CreateQuotationRequest request,
            Authentication authentication,
            HttpServletRequest http) {
        UUID salesUserId = UUID.fromString(authentication.getName());
        return ApiResponse.created(quotationService.create(request, salesUserId),
                "Stock in slip terbit", http.getRequestURI());
    }
}
