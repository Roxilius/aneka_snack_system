package com.anekasnack.sales.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityStatus;
import com.anekasnack.sales.model.ActivityResponse;
import com.anekasnack.sales.service.ActivityQueryService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Sisi BACA kunjungan sales (API_CONTRACT §7).
 *
 * <p><b>Dijaga {@code activity:read}, bukan {@code invoice:read}</b> — keduanya keluarga
 * izin yang berbeda dan tidak saling mewakili: ada peran yang boleh melihat ke mana sales
 * pergi tanpa boleh melihat angka uang yang dibawanya pulang.</p>
 */
@RestController
@RequestMapping("/api/activities")
@RequiredArgsConstructor
public class ActivityController {

    private final ActivityQueryService activityQueryService;

    /**
     * Riwayat kunjungan. {@code outletId} ATAU {@code tripId} wajib — salah satu, tidak
     * harus keduanya; {@code kind} &amp; {@code status} opsional dan boleh digabung.
     *
     * <p><b>{@code outletId} tidak lagi berdiri sendiri</b> (12 Agu 2026). Sejak walk-in
     * dilipat menjadi activity, DDL memaksa {@code kind = 'WALK_IN'} punya {@code outlet_id
     * IS NULL}; mewajibkan {@code outletId} membuat SELURUH penjualan walk-in mustahil
     * terbaca lewat endpoint mana pun, karena {@code NULL = ?} tidak pernah benar di SQL.
     * {@code tripId} melengkapinya menjadi "satu lini masa per trip", memuat kunjungan
     * outlet dan walk-in berdampingan.</p>
     */
    @GetMapping
    @PreAuthorize("hasAuthority('activity:read')")
    public ApiResponse<PageResponse<ActivityResponse>> listActivities(
            @RequestParam(required = false) UUID outletId,
            @RequestParam(required = false) UUID tripId,
            @RequestParam(required = false) ActivityKind kind,
            @RequestParam(required = false) ActivityStatus status,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(
                activityQueryService.listActivities(outletId, tripId, kind, status, pageable),
                "Operation successful", http.getRequestURI());
    }

    /**
     * Satu kunjungan — sumber halaman detail activity (UC-O-18a, 14 Agu 2026).
     *
     * <p>Ada TERPISAH dari daftarnya, bukan sebagai penyaringan di klien: halaman detail
     * yang menyaring hasil daftar akan menarik seratus baris demi satu, dan 404-nya jadi
     * tebakan — "tidak ada di halaman ini" ≠ "tidak ada".</p>
     *
     * <p>TANPA lingkup wajib, berbeda dari daftarnya: id sudah menunjuk satu baris, dan
     * menuntut {@code tripId} di samping id berarti pemanggil harus tahu jawabannya sebelum
     * bertanya. Otorisasinya sama, {@code activity:read}.</p>
     */
    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('activity:read')")
    public ApiResponse<ActivityResponse> getActivity(@PathVariable UUID id,
                                                     HttpServletRequest http) {
        return ApiResponse.ok(activityQueryService.getActivity(id),
                "Operation successful", http.getRequestURI());
    }
}
