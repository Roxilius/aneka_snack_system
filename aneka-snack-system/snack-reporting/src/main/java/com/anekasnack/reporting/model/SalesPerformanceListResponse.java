package com.anekasnack.reporting.model;

import java.util.List;

/**
 * Amplop GET /performance/sales — daftar dan rekapnya berdampingan (API_CONTRACT §14.5).
 *
 * <p><b>TANPA metadata paginasi</b>, berbeda dari {@code ReceivableAgingPage} yang
 * membungkus {@code PageResponse}: barisnya sebanyak sales aktif perusahaan ini —
 * belasan, bukan ribuan — dan memotongnya menjadi halaman berarti layar penilaian
 * menyembunyikan sebagian orang yang justru sedang dinilai. Urutannya karena itu datang
 * dari server lewat {@code ?sortBy=}/{@code ?order=}, bukan dari {@code Pageable}.</p>
 */
public record SalesPerformanceListResponse(
        List<SalesPerformanceResponse> content,
        SalesPerformanceSummaryResponse summary
) {
}
