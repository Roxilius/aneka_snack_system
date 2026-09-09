package com.anekasnack.sales.controller;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.sales.model.CheckoutRequest;
import com.anekasnack.sales.model.CheckoutResponse;
import com.anekasnack.sales.service.CheckoutService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Penutup kunjungan + pencatat barang gratis (API_CONTRACT §10.A.1).
 *
 * <p><b>Izinnya TUNGGAL sejak 26 Agu 2026</b>: {@code activity:create}. Sebelumnya ia
 * bercabang menurut {@code context} — {@code walk_in_sale:create} untuk walk-in — dan cabang
 * itu ikut hilang bersama field-nya: yang ditutup endpoint ini selalu sebuah KUNJUNGAN, dan
 * penjualan di depan van kini salah satu bentuknya. Pembatasan yang sebenarnya tetap berdiri
 * di service — pemegang izin itu pun tidak bisa menutup kunjungan yang bukan miliknya, sebab
 * kunjungan dan trip milik orang lain tidak diakui ada ({@code VisitGuard}).</p>
 *
 * <p><b>Tidak ada POST untuk {@code /foc-transactions}.</b> FOC hanya lahir dari sini, dan
 * itu disengaja: barang gratis selalu berasal dari sebuah kunjungan, jadi pintu masuk yang
 * berdiri sendiri akan melahirkan FOC yang tak bisa ditelusuri ke kedatangan siapa pun.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/checkout")
@RequiredArgsConstructor
public class CheckoutController {

    private final CheckoutService checkoutService;

    /**
     * <b>{@code @Idempotent}</b>: checkout bisa terkirim dua kali dari lapangan (jaringan
     * putus setelah server menerimanya). Tanpa penjaga itu, percobaan kedua akan dibalas 400
     * {@code ACTIVITY_ALREADY_COMPLETED} — penolakan yang benar untuk checkout kedua yang
     * SUNGGUHAN, tetapi salah untuk pengiriman ulang yang isinya persis sama.
     *
     * <p><b>200, bukan 201.</b> Yang dijawab endpoint ini adalah keadaan kunjungan yang
     * berpindah; dokumen FOC yang mungkin ikut lahir adalah efek sampingnya, bukan sumber
     * daya yang dialamati URL ini.</p>
     */
    @PostMapping
    @Idempotent
    @PreAuthorize("hasAuthority('activity:create')")
    public ApiResponse<CheckoutResponse> checkout(@Valid @RequestBody CheckoutRequest request,
                                                  Authentication authentication,
                                                  HttpServletRequest http) {
        UUID salesUserId = UUID.fromString(authentication.getName());
        log.info("Checkout request: activity={}, foc={}",
                request.activityId(),
                request.foc() == null || request.foc().items() == null
                        ? 0 : request.foc().items().size());
        return ApiResponse.ok(checkoutService.checkout(request, salesUserId),
                "Kunjungan ditutup", http.getRequestURI());
    }
}
