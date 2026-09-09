package com.anekasnack.reporting.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.reporting.model.TripMonitorResponse;
import com.anekasnack.reporting.service.TripMonitorService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Monitor trip berjalan (API_CONTRACT §14.7, UC-O-18b).
 *
 * <p><b>{@code /api/monitoring/trips/{id}}, bukan {@code /api/trips/{id}/live-monitor}</b>
 * (keputusan pemilik proyek). Yang dirakit di sini bukan sub-sumber daya milik trip melainkan
 * BACAAN LINTAS MODUL atasnya — kunjungan milik {@code snack-sales}, koordinat milik
 * {@code snack-master}, sisa van milik {@code snack-stock}. Menggantungkannya di bawah
 * {@code /api/trips} akan menaruh endpoint milik modul reporting di dalam ruang URL milik
 * modul trip, dan pembaca berikutnya akan mencarinya di {@code snack-trip}.</p>
 *
 * <p><b>Izinnya {@code trip:read}, sengaja BUKAN izin baru.</b> Layar ini tidak memperlihatkan
 * satu pun hal yang belum boleh dilihat pemegang izin itu: rute, kunjungan, dan dokumen trip
 * semuanya sudah terbuka lewat halaman detail trip. Izin kedua atas data yang sama hanya akan
 * menghasilkan menu yang pasti ditolak, dan dua izin yang harus selalu diberikan bersamaan
 * cepat atau lambat diberikan sendiri-sendiri.</p>
 */
@RestController
@RequestMapping("/api/monitoring")
@RequiredArgsConstructor
public class TripMonitorController {

    private final TripMonitorService tripMonitorService;

    /**
     * Potret satu trip. TANPA satu pun query parameter — seluruh angkanya berlingkup trip,
     * dan tidak ada jendela waktu yang bisa dipilih pembacanya.
     *
     * <p><b>KETIGA status dilayani, tak satu pun dibalas 422</b> (keputusan pemilik proyek).
     * Trip {@code PLANNED} menjawab 200 dengan larik kosong dan {@code lastCheckIn} null —
     * rutenya tetap perlu dilihat sebelum berangkat; trip {@code CLOSED} menjawab potret
     * terakhirnya. Yang menjadi 404 hanya trip yang memang tidak ada.</p>
     */
    @GetMapping("/trips/{id}")
    @PreAuthorize("hasAuthority('trip:read')")
    public ApiResponse<TripMonitorResponse> monitor(@PathVariable UUID id,
                                                    HttpServletRequest http) {
        return ApiResponse.ok(tripMonitorService.monitor(id),
                "Operation successful", http.getRequestURI());
    }
}
