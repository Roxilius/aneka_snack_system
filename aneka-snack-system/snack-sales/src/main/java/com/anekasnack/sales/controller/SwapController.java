package com.anekasnack.sales.controller;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.model.CreateSwapRequest;
import com.anekasnack.sales.model.SwapResponse;
import com.anekasnack.sales.service.SwapQueryService;
import com.anekasnack.sales.service.SwapService;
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
 * Tukar barang (API_CONTRACT §11.5) — langkah ke-4 rantai kunjungan, opsional.
 *
 * <p>Controller TERSENDIRI dan berizin {@code swap:*}, bukan menumpang
 * {@code quotation:create} seperti yang sempat ditulis kontrak lama. Slip mengeluarkan barang
 * untuk DITAGIHKAN; swap menukar barang yang uangnya sudah masuk dan tidak menyentuh tagihan
 * sama sekali — dan yang lebih mungkin dicabut owner justru swap, sebab ia satu-satunya jalur
 * yang mengeluarkan barang dari van tanpa menerbitkan angka penjualan.</p>
 *
 * <p><b>Tanpa jalur ubah maupun batal.</b> Swap tuntas seketika dan barangnya sudah berpindah
 * tangan di depan pemilik toko; yang salah dicatat dikoreksi lewat opname van, sama seperti
 * dokumen lapangan lain yang menggerakkan stok.</p>
 */
@RestController
@RequestMapping("/api/swaps")
@RequiredArgsConstructor
public class SwapController {

    private final SwapQueryService swapQueryService;
    private final SwapService swapService;

    /**
     * Riwayat tukar barang. Salah satu dari keempat penyaring WAJIB (dijaga
     * {@code SalesScope}) — daftar tanpa lingkup memindai seluruh tabel lewat endpoint yang
     * dirancang untuk satu kunjungan.
     */
    @GetMapping
    @PreAuthorize("hasAuthority('swap:read')")
    public ApiResponse<PageResponse<SwapResponse>> listSwaps(
            @RequestParam(required = false) UUID activityId,
            @RequestParam(required = false) UUID tripId,
            @RequestParam(required = false) UUID outletId,
            @RequestParam(required = false) UUID quotationId,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(
                swapQueryService.listSwaps(activityId, tripId, outletId, quotationId, pageable),
                "Operation successful", http.getRequestURI());
    }

    /** Catat penukaran. Pelakunya dari TOKEN, tidak pernah dari body. */
    @PostMapping
    @Idempotent
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('swap:create')")
    public ApiResponse<SwapResponse> create(
            @Valid @RequestBody CreateSwapRequest request,
            Authentication authentication,
            HttpServletRequest http) {
        UUID salesUserId = UUID.fromString(authentication.getName());
        return ApiResponse.created(swapService.create(request, salesUserId),
                "Tukar barang tercatat", http.getRequestURI());
    }
}
