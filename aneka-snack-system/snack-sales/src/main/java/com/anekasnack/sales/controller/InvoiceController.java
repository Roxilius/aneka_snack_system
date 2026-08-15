package com.anekasnack.sales.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.model.InvoiceResponse;
import com.anekasnack.sales.model.SalesSummaryResponse;
import com.anekasnack.sales.service.InvoiceQueryService;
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

import java.util.List;
import java.util.UUID;

/**
 * Sisi BACA invoice (API_CONTRACT §8).
 *
 * <p><b>Izin {@code invoice:read}</b> — keluarga TERSENDIRI, bukan menumpang
 * {@code dashboard:view_owner}. Alasannya: sales lapangan nanti perlu membaca invoice
 * miliknya sendiri di mobile, sedangkan {@code dashboard:view_owner} definitif owner-only.
 * V002 memberikan {@code invoice:read} ke OWNER + SALES_STAFF dan mengecualikan
 * WAREHOUSE_STAFF secara eksplisit: gudang memegang {@code product:read} &amp;
 * {@code outlet:read} tapi tidak boleh melihat angka uang.</p>
 *
 * <p><b>Daftarnya WAJIB ber-lingkup, tapi lingkupnya tidak harus outlet</b> (12 Agu 2026).
 * Tidak ada endpoint "seluruh invoice": layar yang membutuhkannya belum ada, dan membuka
 * daftar tanpa filter berarti memutuskan bentuk paginasi &amp; filternya sekarang tanpa
 * layar yang mengujinya (TECH_DEBT T-4). Yang berubah: {@code outletId} boleh diganti
 * {@code tripId}. Sebelumnya {@code outletId} satu-satunya lingkup yang diterima, dan
 * karena dokumen WALK-IN punya {@code outlet_id IS NULL} — sedangkan {@code NULL = ?}
 * tidak pernah benar di SQL — seluruh penjualan walk-in bisa TERCATAT tapi tak pernah
 * TERBACA lewat endpoint mana pun. {@code trip_id} NOT NULL termasuk untuk walk-in, jadi
 * itulah jalan masuknya.</p>
 */
@RestController
@RequestMapping("/api/invoices")
@RequiredArgsConstructor
public class InvoiceController {

    private final InvoiceQueryService invoiceQueryService;

    /**
     * Riwayat transaksi. {@code outletId} ATAU {@code tripId} ATAU {@code activityId}
     * wajib — salah satu, tidak harus semuanya.
     *
     * <p>{@code activityId} (14 Agu 2026) melayani halaman detail kunjungan, yang butuh
     * invoice LENGKAP beserta barisnya; {@code /quotations} hanya membawa ringkasan
     * invoice tanpa item. Ia menyaring menembus quotation, sebab {@code invoices} tak
     * punya {@code activity_id} sendiri.</p>
     *
     * <p><b>{@code status} (14 Agu 2026) boleh disebut BERKALI-KALI</b> —
     * {@code ?status=UNPAID&amp;status=PARTIAL} adalah cara halaman
     * {@code /owner/receivables/{outletId}} meminta invoice yang masih beredar (§13.2).
     * Ia daftar, bukan nilai tunggal, karena "beredar" memang DUA status sekaligus:
     * definisi yang sama dipakai {@code ReceivableRepository} di setiap query piutang.
     * Endpoint {@code GET /receivables/{outletId}/invoices} tersendiri sengaja TIDAK
     * dibuat — ia jalur baca invoice KEDUA, dan aturan "mana yang dianggap beredar" akan
     * hidup di dua tempat sekaligus.</p>
     *
     * <p>Ia SARINGAN, bukan lingkup: tidak menyebutnya berarti seluruh status, dan salah
     * satu dari {@code outletId}/{@code tripId}/{@code activityId} tetap wajib.</p>
     */
    @GetMapping
    @PreAuthorize("hasAuthority('invoice:read')")
    public ApiResponse<PageResponse<InvoiceResponse>> listInvoices(
            @RequestParam(required = false) UUID outletId,
            @RequestParam(required = false) UUID tripId,
            @RequestParam(required = false) UUID activityId,
            @RequestParam(required = false) List<InvoiceStatus> status,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(
                invoiceQueryService.listInvoices(outletId, tripId, activityId, status, pageable),
                "Operation successful", http.getRequestURI());
    }

    /**
     * KPI "Penjualan N hari". Dipetakan sebagai path statis TERPISAH dari daftarnya —
     * bukan `/invoices/{id}` yang kebetulan bernama "summary".
     *
     * <p>{@code days} punya default supaya layar tidak perlu menebak periode, tapi tetap
     * dikembalikan di respons: angka tanpa periode yang jelas tidak bisa dibaca.</p>
     */
    @GetMapping("/summary")
    @PreAuthorize("hasAuthority('invoice:read')")
    public ApiResponse<SalesSummaryResponse> salesSummary(
            @RequestParam UUID outletId,
            @RequestParam(defaultValue = "30") int days,
            HttpServletRequest http) {
        return ApiResponse.ok(invoiceQueryService.salesSummary(outletId, days),
                "Operation successful", http.getRequestURI());
    }
}
