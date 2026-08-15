package com.anekasnack.sales.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.sales.entity.FocReason;
import com.anekasnack.sales.service.FocQueryService;
import com.anekasnack.sales.service.FocQueryService.FocListPage;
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
 * Laporan FOC (pemberian barang gratis) — daftar + rekapnya berdampingan (§10.A.2,
 * 14 Agu 2026). Tidak ada POST-nya: FOC hanya lahir dari {@code POST /checkout}.
 *
 * <p>Dijaga {@code activity:read}, bukan {@code dashboard:view_owner}: FOC selalu lahir
 * dari sebuah kunjungan ({@code foc_transactions.activity_id}), jadi hak membacanya adalah
 * hak membaca kunjungannya. Mengunci ke izin owner membuat kartu FOC di halaman detail
 * kunjungan (UC-O-18a) hanya terlihat owner — pemegang {@code activity:read} lain membuka
 * halaman yang sama tanpa kartu itu, dan tak ada yang menjelaskan kenapa.</p>
 */
@RestController
@RequestMapping("/api/foc-transactions")
@RequiredArgsConstructor
public class FocController {

    private final FocQueryService focQueryService;

    /**
     * <b>SELURUH parameter opsional — endpoint ini boleh dipanggil TANPA lingkup</b>,
     * satu-satunya daftar sisi baca penjualan yang begitu.
     *
     * <p>Bedanya dari {@code /invoices}, {@code /activities}, {@code /quotations}, dan
     * {@code /receipts} disengaja: keempatnya lensa per-outlet/per-trip, sedangkan ini
     * LAPORAN (UC-O-22). "Berapa banyak barang gratis keluar bulan ini" memang pertanyaan
     * se-perusahaan, dan mewajibkan lingkup membuat laporannya mustahil tanpa menyebut trip
     * satu per satu. Kekhawatiran "daftar tak berbatas" (TECH_DEBT T-4) dijawab paginasi +
     * {@code dateFrom}/{@code dateTo}, bukan dengan menutup pintunya.</p>
     *
     * <p>{@code summary} dihitung atas SELURUH hasil filter, bukan atas halaman yang
     * tampil — layar TIDAK boleh menjumlahkannya ulang dari {@code content}.</p>
     *
     * <p><b>TIDAK ada batas rentang maksimum, dan itu keputusan sadar (14 Agu 2026).</b>
     * Panggilan polos tanpa satu filter pun memang memindai seluruh tabel demi menghitung
     * {@code summary} — paginasi tak menolong bagian itu, sebab rekap yang hanya menjumlah
     * satu halaman adalah rekap yang bohong.</p>
     *
     * <p>Dua pagar dipertimbangkan lalu DITOLAK. (1) Mengisi baku 30 hari di server saat
     * tanggal kosong: server jadi diam-diam menjawab pertanyaan yang berbeda dari yang
     * ditanyakan pemanggil. (2) Mewajibkan tanggal saat lingkup kosong: menutup laporan
     * sepanjang-masa demi masalah yang belum ada. Kedua layar pemakainya SELALU mengirim
     * filter — kartu detail kunjungan mengirim {@code activityId}, laporan owner mengirim
     * rentang tanggal berbaku 30 hari — jadi pemindaian penuh hanya terjadi bila ada yang
     * mengetik URL-nya langsung. Bila tabel ini kelak tumbuh sampai puluhan ribu baris,
     * pasang indeks pada {@code given_at} lebih dulu; menutup pintunya langkah terakhir,
     * bukan pertama.</p>
     */
    @GetMapping
    @PreAuthorize("hasAuthority('activity:read')")
    public ApiResponse<FocListPage> listFoc(
            @RequestParam(required = false) UUID activityId,
            @RequestParam(required = false) UUID tripId,
            @RequestParam(required = false) UUID outletId,
            @RequestParam(required = false) FocReason reason,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate dateTo,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(
                focQueryService.listFoc(activityId, tripId, outletId, reason,
                        dateFrom, dateTo, pageable),
                "Operation successful", http.getRequestURI());
    }
}
