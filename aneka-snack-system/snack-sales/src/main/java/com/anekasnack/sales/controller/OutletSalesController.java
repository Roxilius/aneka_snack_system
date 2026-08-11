package com.anekasnack.sales.controller;

import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityStatus;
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
 * <p><b>Setiap daftar WAJIB ber-lingkup, tapi lingkupnya tidak harus outlet</b>
 * (12 Agu 2026). Tidak ada endpoint "seluruh invoice" di sini: layar yang
 * membutuhkannya belum ada, dan membuka daftar tanpa filter berarti memutuskan bentuk
 * paginasi & filternya sekarang tanpa layar yang mengujinya (TECH_DEBT T-4). Yang
 * berubah: {@code outletId} boleh diganti {@code tripId}. Sebelumnya {@code outletId}
 * satu-satunya lingkup yang diterima, dan karena dokumen WALK-IN punya
 * {@code outlet_id IS NULL} — sedangkan {@code NULL = ?} tidak pernah benar di SQL —
 * seluruh penjualan walk-in bisa TERCATAT tapi tak pernah TERBACA lewat endpoint mana
 * pun. {@code trip_id} NOT NULL termasuk untuk walk-in, jadi itulah jalan masuknya.</p>
 */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class OutletSalesController {

    private final OutletSalesService outletSalesService;

    @GetMapping("/invoices")
    @PreAuthorize("hasAuthority('invoice:read')")
    public ApiResponse<PageResponse<InvoiceResponse>> listInvoices(
            @RequestParam(required = false) UUID outletId,
            @RequestParam(required = false) UUID tripId,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(outletSalesService.listInvoices(outletId, tripId, pageable),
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

    /**
     * Riwayat kunjungan. {@code outletId} ATAU {@code tripId} wajib — salah satu, tidak
     * harus keduanya; {@code kind} & {@code status} opsional dan boleh digabung.
     *
     * <p><b>{@code outletId} tidak lagi berdiri sendiri</b> (12 Agu 2026). Sejak walk-in dilipat
     * menjadi activity, DDL memaksa {@code kind = 'WALK_IN'} punya {@code outlet_id
     * IS NULL}; mewajibkan {@code outletId} membuat SELURUH penjualan walk-in mustahil
     * terbaca lewat endpoint mana pun, karena {@code NULL = ?} tidak pernah benar di
     * SQL. {@code tripId} melengkapinya menjadi "satu lini masa per trip", memuat
     * kunjungan outlet dan walk-in berdampingan.</p>
     */
    @GetMapping("/activities")
    @PreAuthorize("hasAuthority('activity:read')")
    public ApiResponse<PageResponse<ActivityResponse>> listActivities(
            @RequestParam(required = false) UUID outletId,
            @RequestParam(required = false) UUID tripId,
            @RequestParam(required = false) ActivityKind kind,
            @RequestParam(required = false) ActivityStatus status,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(
                outletSalesService.listActivities(outletId, tripId, kind, status, pageable),
                "Operation successful", http.getRequestURI());
    }
}
