package com.anekasnack.sales.controller;

import com.anekasnack.sales.model.ActivityResponse;
import com.anekasnack.sales.model.InvoiceResponse;
import com.anekasnack.sales.model.ReceivableResponse;
import com.anekasnack.sales.model.SalesSummaryResponse;
import com.anekasnack.sales.service.OutletSalesService;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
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
 * Sisi BACA modul penjualan yang dibutuhkan back-office (API_CONTRACT §7, §8, §13).
 *
 * <p>Satu controller untuk empat endpoint karena semuanya dilayani
 * {@link OutletSalesService} yang sama dan dipanggil bersamaan oleh satu layar
 * (detail outlet). Memecahnya per resource akan menyebar tiga baris kode ke tiga
 * berkas tanpa menambah kejelasan apa pun.</p>
 *
 * <p><b>Izin.</b> {@code invoice:read} untuk angka uang (transaksi, ringkasan
 * penjualan, piutang) dan {@code activity:read} untuk kunjungan — keluarga TERSENDIRI,
 * bukan menumpang {@code dashboard:view_owner}. Alasannya: sales lapangan nanti perlu
 * membaca invoice dan kunjungannya sendiri di mobile, sedangkan
 * {@code dashboard:view_owner} definitif owner-only. V002 memberikannya ke OWNER +
 * SALES_STAFF dan mengecualikan WAREHOUSE_STAFF secara eksplisit.</p>
 *
 * <p>Semuanya WAJIB ber-{@code outletId}: tidak ada endpoint "seluruh invoice" di sini.
 * Layar yang membutuhkannya belum ada, dan membuka daftar tanpa filter berarti
 * memutuskan bentuk paginasi & filternya sekarang, tanpa layar yang mengujinya.</p>
 */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class OutletSalesController {

    private final OutletSalesService outletSalesService;

    @GetMapping("/invoices")
    @PreAuthorize("hasAuthority('invoice:read')")
    public ApiResponse<PageResponse<InvoiceResponse>> listInvoices(
            @RequestParam UUID outletId,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(outletSalesService.listInvoices(outletId, pageable),
                "Operation successful", http.getRequestURI());
    }

    /**
     * KPI "Penjualan N hari". Dipetakan sebagai path statis TERPISAH dari
     * {@code /invoices} — bukan `/invoices/{id}` yang kebetulan bernama "summary".
     *
     * <p>{@code days} punya default supaya layar tidak perlu menebak periode, tapi tetap
     * dikembalikan di respons: angka tanpa periode yang jelas tidak bisa dibaca.</p>
     */
    @GetMapping("/invoices/summary")
    @PreAuthorize("hasAuthority('invoice:read')")
    public ApiResponse<SalesSummaryResponse> salesSummary(
            @RequestParam UUID outletId,
            @RequestParam(defaultValue = "30") int days,
            HttpServletRequest http) {
        return ApiResponse.ok(outletSalesService.salesSummary(outletId, days),
                "Operation successful", http.getRequestURI());
    }

    /** Piutang berjalan satu outlet — dihitung `ReceivableRepository`, satu-satunya
     *  tempat aturan piutang (termasuk ambang OVERDUE 30 hari) ditulis. */
    @GetMapping("/receivables")
    @PreAuthorize("hasAuthority('invoice:read')")
    public ApiResponse<ReceivableResponse> receivable(
            @RequestParam UUID outletId, HttpServletRequest http) {
        return ApiResponse.ok(outletSalesService.receivable(outletId),
                "Operation successful", http.getRequestURI());
    }

    @GetMapping("/activities")
    @PreAuthorize("hasAuthority('activity:read')")
    public ApiResponse<PageResponse<ActivityResponse>> listActivities(
            @RequestParam UUID outletId,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(outletSalesService.listActivities(outletId, pageable),
                "Operation successful", http.getRequestURI());
    }
}
