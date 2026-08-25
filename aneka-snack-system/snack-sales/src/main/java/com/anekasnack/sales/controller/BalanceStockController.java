package com.anekasnack.sales.controller;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.model.BalanceStockDocumentResponse;
import com.anekasnack.sales.model.BalanceStockRequest;
import com.anekasnack.sales.model.BalanceStockResponse;
import com.anekasnack.sales.service.BalanceStockQueryService;
import com.anekasnack.sales.service.BalanceStockService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Balance stock (API_CONTRACT §9.1) — menutup satu stock in slip.
 *
 * <p>Controller TERSENDIRI, bukan menumpang {@code QuotationController}: keduanya menyentuh
 * dokumen yang sama tetapi berizin berbeda ({@code balance_stock:create} vs
 * {@code quotation:create}), dan itu memang wewenang yang berbeda — yang satu mengeluarkan
 * barang dari van, yang satu menutup hitungannya dan menerbitkan tagihan.</p>
 *
 * <p><b>Sisi BACA ditambahkan 23 Agu 2026, mencabut keputusan sebelumnya.</b> Javadoc ini
 * dulu berbunyi: "Tidak ada sisi BACA di sini — hasil balance terbaca lewat dokumen yang
 * disentuhnya (slipnya di {@code GET /quotations}, tagihannya di {@code GET /invoices},
 * gerakan barangnya di riwayat mutasi stok); endpoint baca tersendiri hanya akan menjadi
 * cara KEDUA menanyakan hal yang sama."</p>
 *
 * <p>Alasan itu benar selama yang ditanyakan adalah AKIBAT balance. Ia berhenti benar begitu
 * yang ditanyakan adalah balance ITU SENDIRI — berapa yang dikembalikan per produk, per
 * kondisi. Angka itu tidak muncul di slip, tidak di invoice, dan tidak di riwayat mutasi
 * (yang mencatat gerakan, bukan hitungan rak). Satu-satunya tempatnya adalah
 * {@code activity_stock_returns}, yang sebelum ini tak punya jalan keluar sama sekali.</p>
 *
 * <p>Yang memaksanya lahir: aplikasi mobile memajang riwayat kunjungan per activity, dan
 * dokumen balance TIDAK punya tabel cache di perangkat — slip punya, invoice punya, balance
 * tidak. Satu-satunya jejaknya di sana adalah payload entri antreannya sendiri, yang hidup
 * hanya di perangkat yang mencatatnya dan hilang PERMANEN begitu sales ganti HP, memasang
 * ulang aplikasi, atau menekan "Hapus data lokal" — termasuk ketika dibutuhkan menjawab
 * sanggahan outlet atas tagihannya.</p>
 */
@RestController
@RequestMapping("/api/balance-stock")
@RequiredArgsConstructor
public class BalanceStockController {

    private final BalanceStockService balanceStockService;
    private final BalanceStockQueryService balanceStockQueryService;

    /**
     * Daftar dokumen balance — dikelompokkan per {@code (activityId, quotationId)}.
     *
     * <p>Izinnya {@code balance_stock:read}, keluarga sendiri, BUKAN menumpang
     * {@code invoice:read} seperti {@code GET /quotations}: menumpang membuat pencabutan
     * akses balance kelak mustahil tanpa ikut mencabut akses invoice, padahal keduanya
     * menjawab pertanyaan yang berbeda.</p>
     *
     * <p><b>Minimal satu dari {@code activityId}/{@code tripId} wajib</b> — ditegakkan
     * service. Tanpa penyaring berlingkup, panggilan ini memindai tabel yang tumbuh seumur
     * pemakaian sistem, bukan seumur trip.</p>
     *
     * <p>Berpaginasi, dan yang dipaginasi adalah DOKUMEN, bukan baris produknya — alasannya
     * di {@code BalanceStockDocumentRow}. Layar mobile menariknya sebagai infinite scroll,
     * jadi metadata halamannya memang dipakai, bukan sekadar diikutkan.</p>
     */
    @GetMapping
    @PreAuthorize("hasAuthority('balance_stock:read')")
    public ApiResponse<PageResponse<BalanceStockDocumentResponse>> listBalanceStock(
            @RequestParam(required = false) UUID activityId,
            @RequestParam(required = false) UUID tripId,
            @RequestParam(required = false) UUID outletId,
            @RequestParam(required = false) UUID quotationId,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(
                balanceStockQueryService.listDocuments(activityId, tripId, outletId, quotationId,
                        pageable),
                "Operation successful", http.getRequestURI());
    }

    /**
     * <p><b>{@code @Idempotent}</b>: ia memindahkan stok DAN menerbitkan tagihan. Terkirim
     * dua kali, barangnya masuk van dua kali dan outlet menerima dua tagihan untuk titipan
     * yang sama — dan tak satu pun dari keduanya terlihat salah dari layar mana pun.</p>
     */
    @PostMapping
    @Idempotent
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('balance_stock:create')")
    public ApiResponse<BalanceStockResponse> create(@Valid @RequestBody BalanceStockRequest request,
                                                    Authentication authentication,
                                                    HttpServletRequest http) {
        UUID salesUserId = UUID.fromString(authentication.getName());
        return ApiResponse.created(balanceStockService.create(request, salesUserId),
                "Balance stock tercatat", http.getRequestURI());
    }
}
