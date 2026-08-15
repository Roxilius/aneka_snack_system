package com.anekasnack.sales.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.sales.model.ReceivableAgingBucket;
import com.anekasnack.sales.model.ReceivableAgingStatus;
import com.anekasnack.sales.model.ReceivableResponse;
import com.anekasnack.sales.service.ReceivableQueryService;
import com.anekasnack.sales.service.ReceivableQueryService.ReceivableAgingPage;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Piutang berjalan — dua endpoint yang menjawab DUA pertanyaan berbeda (API_CONTRACT
 * §13.1 &amp; §13.1a).
 *
 * <p>Dijaga {@code invoice:read}, izin yang sama dengan {@code /invoices}: piutang adalah
 * sisa tagihan invoice, jadi memisahkan izinnya berarti ada peran yang boleh melihat
 * tagihannya tapi tidak sisanya.</p>
 *
 * <p>{@code GET /receivables} berbentuk objek TUNGGAL — karena itu {@code outletId} di
 * sana WAJIB (bukan "salah satu lingkup" seperti di daftar lain): pertanyaannya memang
 * "berapa piutang outlet ini", dan tanpa outlet tidak ada yang bisa dijawab. Ia SELALU
 * membalas, termasuk nol ber-status {@code PAID} untuk outlet yang sehat.</p>
 *
 * <p>{@code GET /receivables/aging} (14 Agu 2026) adalah daftar PEKERJAAN se-perusahaan:
 * seluruh parameternya opsional, dan outlet yang lunas justru TIDAK muncul. Keduanya
 * sengaja tidak disatukan — lihat javadoc {@link #listAging}.</p>
 */
@RestController
@RequestMapping("/api/receivables")
@RequiredArgsConstructor
public class ReceivableController {

    private final ReceivableQueryService receivableQueryService;

    /**
     * Angkanya dihitung {@code ReceivableRepository}, satu-satunya tempat aturan piutang
     * (termasuk ambang OVERDUE 30 hari) ditulis.
     */
    @GetMapping
    @PreAuthorize("hasAuthority('invoice:read')")
    public ApiResponse<ReceivableResponse> receivable(
            @RequestParam UUID outletId, HttpServletRequest http) {
        return ApiResponse.ok(receivableQueryService.receivable(outletId),
                "Operation successful", http.getRequestURI());
    }  

    /**
     * Daftar piutang SE-PERUSAHAAN + rekapnya berdampingan — layar {@code /owner/receivables}
     * (§13.1a, UC-O-20). <b>SELURUH parameter opsional.</b>
     *
     * <p><b>Path TERSENDIRI, bukan {@code GET /receivables} yang dilonggarkan.</b> Menjadikan
     * {@code outletId} opsional di sana berarti satu URL dengan DUA bentuk respons — dan yang
     * lebih tajam: daftar ini MEMBUANG outlet yang lunas (UC-O-20 E1), sehingga kartu piutang
     * di {@code /owner/outlets/{id}} justru kehilangan datanya persis pada outlet yang sehat.</p>
     *
     * <p>{@code status} dan {@code bucket} berupa enum, bukan {@code String}: salah ketik harus
     * ditolak Spring sebagai 400 di gerbang — lolos ke SQL lalu membalas daftar kosong akan
     * terbaca di layar sebagai "tidak ada piutang", jawaban yang keliru dan menenangkan.</p>
     *
     * <p><b>{@code ?sort=} tidak berefek</b> — urutan "jatuh tempo terlama dulu" ditetapkan
     * query native, dan service membuang sort dari {@code Pageable} supaya tidak lahir
     * {@code ORDER BY} kedua yang merusak SQL-nya.</p>
     *
     * <p>{@code summary} dihitung atas SELURUH hasil filter, bukan atas halaman yang tampil —
     * layar TIDAK boleh menjumlahkannya ulang dari {@code content}.</p>
     */
    @GetMapping("/aging")
    @PreAuthorize("hasAuthority('invoice:read')")
    public ApiResponse<ReceivableAgingPage> listAging(
            @RequestParam(required = false) UUID outletId,
            @RequestParam(required = false) ReceivableAgingStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate dueBefore,
            @RequestParam(required = false) ReceivableAgingBucket bucket,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(
                receivableQueryService.listAging(outletId, status, dueBefore, bucket, pageable),
                "Operation successful", http.getRequestURI());
    }
}
