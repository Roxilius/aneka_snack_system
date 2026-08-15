package com.anekasnack.sales.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityStatus;
import com.anekasnack.sales.model.ActivityResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/**
 * SISI BACA kunjungan sales (API_CONTRACT §7).
 *
 * <p>Berakhiran {@code QueryService}: check-in, checkout, dan pembatalan kunjungan
 * dilakukan aplikasi mobile lewat endpoint tulisnya sendiri yang belum digarap
 * (TECH_DEBT T-2). Nama {@code ActivityService} disisakan untuk sisi itu.</p>
 */
public interface ActivityQueryService {

    /**
     * Riwayat kunjungan beserta fotonya, terbaru dulu. {@code kind} &amp; {@code status}
     * opsional.
     *
     * <p>{@code outletId} ATAU {@code tripId} wajib ada — salah satu, tidak harus
     * keduanya (API_CONTRACT §7.5); tanpa keduanya {@code VALIDATION_FAILED}.
     * {@code outletId} tidak lagi berdiri sendiri karena walk-in adalah activity TANPA
     * outlet (DDL memaksa {@code outlet_id IS NULL} untuk {@code kind = WALK_IN}),
     * sehingga mewajibkannya membuat seluruh penjualan walk-in mustahil dibaca —
     * {@code tripId} adalah jalan masuk ke baris itu.</p>
     */
    PageResponse<ActivityResponse> listActivities(UUID outletId, UUID tripId,
                                                  ActivityKind kind, ActivityStatus status,
                                                  Pageable pageable);

    /**
     * Satu kunjungan beserta fotonya — sumber halaman detail activity (UC-O-18a).
     *
     * <p>Ada karena daftar tidak bisa menggantikannya: halaman detail yang menyaring
     * hasil {@link #listActivities} di klien akan menarik seratus baris demi satu, dan
     * 404-nya jadi tebakan ("tidak ada di halaman ini" ≠ "tidak ada").</p>
     *
     * <p>TANPA lingkup wajib, berbeda dari daftarnya: id sudah menunjuk satu baris, dan
     * menuntut {@code tripId} di samping id berarti pemanggil harus tahu jawabannya
     * sebelum bertanya.</p>
     *
     * @throws com.anekasnack.common.exception.ResourceNotFoundException bila tak ada
     */
    ActivityResponse getActivity(UUID activityId);
}
