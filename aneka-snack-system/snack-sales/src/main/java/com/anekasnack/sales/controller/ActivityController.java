package com.anekasnack.sales.controller;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityStatus;
import com.anekasnack.sales.model.ActivityPhotoResponse;
import com.anekasnack.sales.model.ActivityResponse;
import com.anekasnack.sales.model.AddActivityPhotosRequest;
import com.anekasnack.sales.model.CancelActivityRequest;
import com.anekasnack.sales.model.CancelActivityResponse;
import com.anekasnack.sales.model.CreateActivityRequest;
import com.anekasnack.sales.service.ActivityCancelService;
import com.anekasnack.sales.service.ActivityQueryService;
import com.anekasnack.sales.service.ActivityService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/**
 * Kunjungan sales (API_CONTRACT §7) — sisi baca sejak 12 Agu 2026, sisi TULIS sejak
 * 21 Agu 2026 (check-in + foto, melunasi bagian pertama TECH_DEBT T-2).
 *
 * <p><b>Baca dijaga {@code activity:read}, tulis dijaga {@code activity:create}</b> — dan
 * keduanya bukan {@code invoice:read}: ada peran yang boleh melihat ke mana sales pergi
 * tanpa boleh melihat angka uang yang dibawanya pulang.</p>
 *
 * <p><b>Yang TIDAK ada di sini: penutup kunjungan.</b> {@code POST /activities/{id}/complete}
 * (§7.3) DICABUT 21 Agu 2026 — yang menutup kunjungan adalah {@code POST /checkout}
 * (§10.A.1), satu pintu sesuai UC-S-14. Dua endpoint yang menghasilkan status sama berarti
 * dua tempat yang harus mengurus akibat yang sama, dan yang satu pasti tertinggal.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/activities")
@RequiredArgsConstructor
public class ActivityController {

    private final ActivityQueryService activityQueryService;
    private final ActivityService activityService;
    private final ActivityCancelService activityCancelService;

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

    /**
     * Check-in kunjungan (§7.1) — melunasi bagian pertama TECH_DEBT T-2.
     *
     * <p><b>Pelakunya diambil dari TOKEN, tidak pernah dari body.</b> Kunjungan adalah bukti
     * siapa mendatangi siapa; pelaku yang bisa diketik klien membuat bukti itu tak berarti
     * apa-apa. Pola yang sama dengan {@code POST /receipts/office}.</p>
     *
     * <p><b>{@code @Idempotent}</b>: check-in bisa terkirim dua kali dari lapangan (jaringan
     * putus setelah server menerimanya), dan kunjungan ganda merusak metrik "berapa outlet
     * dikunjungi" tanpa terlihat rusak.</p>
     */
    @PostMapping
    @Idempotent
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('activity:create')")
    public ApiResponse<ActivityResponse> checkIn(@Valid @RequestBody CreateActivityRequest request,
                                                 Authentication authentication,
                                                 HttpServletRequest http) {
        UUID salesUserId = UUID.fromString(authentication.getName());
        log.info("Activity check-in request: id={}, trip={}, outlet={}, photos={}",
                request.id(), request.tripId(), request.outletId(),
                request.photoUrls() != null ? request.photoUrls().size() : 0);
        return ApiResponse.created(activityService.checkIn(request, salesUserId),
                "Check-in tercatat", http.getRequestURI());
    }

    /**
     * Foto bukti yang diambil SESUDAH check-in (§7.2) — etalase setelah barang ditata,
     * kondisi barang yang diretur.
     *
     * <p><b>JSON, bukan multipart</b> (21 Agu 2026): berkasnya tidak pernah melewati backend.
     * Klien meminta izin unggah (§17.1), meng-{@code PUT} langsung ke penyimpanan, lalu
     * mengirim URL hasilnya ke sini — dan URL di luar terbitan server ditolak
     * {@code FILE_URL_INVALID}.</p>
     *
     * <p>Foto saat TIBA tidak lewat sini melainkan ikut di body check-in: di lapangan tanpa
     * sinyal, activity-nya belum punya id yang bisa ditulis di URL ini.</p>
     */
    @PostMapping("/{id}/photos")
    @Idempotent
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('activity:create')")
    public ApiResponse<List<ActivityPhotoResponse>> addPhotos(
            @PathVariable UUID id,
            @Valid @RequestBody AddActivityPhotosRequest request,
            Authentication authentication,
            HttpServletRequest http) {
        UUID salesUserId = UUID.fromString(authentication.getName());
        return ApiResponse.created(activityService.addPhotos(id, request, salesUserId),
                "Foto tersimpan", http.getRequestURI());
    }

    /**
     * Membatalkan kunjungan beserta SELURUH isinya (§7.4, UC-S-08) — melunasi sisa terakhir
     * TECH_DEBT T-2.
     *
     * <p><b>Murni untuk membatalkan catatan yang KELIRU</b>, bukan merekam toko tutup. Toko
     * tutup dicatat saat check-in lewat {@code serviceType = CLOSED} (§7.1); dipakai di sini
     * ia akan meniadakan kunjungan yang sebenarnya sah.</p>
     *
     * <p><b>{@code @Idempotent}</b>: jalur ini ONLINE-ONLY dan dijalankan dari lapangan dengan
     * sinyal seadanya, jadi ia justru yang paling mungkin ditekan dua kali karena balasannya
     * tak kunjung terlihat. Cache idempotency hanya menyimpan 2xx, sehingga percobaan yang
     * gagal tidak meninggalkan jejak yang menelan percobaan berikutnya.</p>
     *
     * <p><b>Owner boleh membatalkan kunjungan sales LAIN.</b> Keputusannya diambil DI SINI,
     * dari otoritas token, lalu diserahkan ke service sebagai boolean — service penjualan
     * tidak mengenal nama peran, dan {@code dashboard:view_owner} adalah penanda yang sudah
     * dipakai shell owner di web. Tanpa ini, {@code activity:cancel} yang dipegang OWNER sejak
     * seed V003 adalah izin tanpa satu pun jalur pemakaian.</p>
     */
    @PostMapping("/{id}/cancel")
    @Idempotent
    @PreAuthorize("hasAuthority('activity:cancel')")
    public ApiResponse<CancelActivityResponse> cancel(
            @PathVariable UUID id,
            @Valid @RequestBody CancelActivityRequest request,
            Authentication authentication,
            HttpServletRequest http) {
        UUID actorId = UUID.fromString(authentication.getName());
        boolean canCancelAnyones = authentication.getAuthorities().stream()
                .anyMatch(authority -> "dashboard:view_owner".equals(authority.getAuthority()));
        log.info("Cancel activity request: id={}, actor={}, owner={}", id, actorId, canCancelAnyones);
        return ApiResponse.ok(
                activityCancelService.cancel(id, request, actorId, canCancelAnyones),
                "Kunjungan dibatalkan", http.getRequestURI());
    }
}
