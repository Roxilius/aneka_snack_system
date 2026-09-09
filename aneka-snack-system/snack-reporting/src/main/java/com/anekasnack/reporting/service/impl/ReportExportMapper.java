package com.anekasnack.reporting.service.impl;

import com.anekasnack.reporting.entity.ReportExport;
import com.anekasnack.reporting.entity.ReportExportStatus;
import com.anekasnack.reporting.model.ReportExportFilters;
import com.anekasnack.reporting.model.ReportExportResponse;
import com.anekasnack.reporting.repository.projection.ReportExportView;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * Terjemahan job ekspor → bentuk wire (UC-O-26 §19).
 *
 * <p>Terpisah dari service karena dipakai DUA jalur yang berbeda bentuk sumbernya: daftar &
 * status membaca projection {@link ReportExportView} (tanpa byte berkas), sedangkan poller
 * memegang entity utuh. Satu tempat yang menerjemahkannya membuat kedua jalur mustahil
 * melaporkan {@code downloadable} yang berbeda untuk job yang sama.</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ReportExportMapper {

    private final ObjectMapper objectMapper;

    public ReportExportResponse toResponse(ReportExportView v) {
        return new ReportExportResponse(
                v.getId(), v.getReportType(), v.getFormat(), v.getStatus(),
                v.getDateFrom(), v.getDateTo(), readFilters(v.getFiltersJson()),
                v.getRowCount(), v.getFileName(), v.getFileSizeBytes(),
                v.getErrorCode(), v.getErrorMessage(),
                downloadable(v.getStatus(), v.getFileSizeBytes(), v.getExpiresAt()),
                v.getStartedAt(), v.getFinishedAt(), v.getExpiresAt(), v.getCreatedAt());
    }

    public ReportExportResponse toResponse(ReportExport e) {
        return new ReportExportResponse(
                e.getId(), e.getReportType(), e.getFormat(), e.getStatus(),
                e.getDateFrom(), e.getDateTo(), readFilters(e.getFiltersJson()),
                e.getRowCount(), e.getFileName(), e.getFileSizeBytes(),
                e.getErrorCode(), e.getErrorMessage(),
                downloadable(e.getStatus(), e.getFileSizeBytes(), e.getExpiresAt()),
                e.getStartedAt(), e.getFinishedAt(), e.getExpiresAt(), e.getCreatedAt());
    }

    /**
     * Dihitung SERVER, sengaja tidak diserahkan ke layar untuk disimpulkan dari
     * {@code status}: berkas yang sudah disapu cleanup tetap {@code SUCCEEDED}, dan tombol
     * unduh yang hanya melihat status akan menawarkan berkas yang tidak ada lagi.
     */
    private boolean downloadable(ReportExportStatus status, Integer fileSizeBytes,
                                 LocalDateTime expiresAt) {
        return status == ReportExportStatus.SUCCEEDED
                && fileSizeBytes != null
                && expiresAt != null
                && expiresAt.isAfter(LocalDateTime.now(java.time.ZoneOffset.UTC));
    }

    /**
     * Baca saringan dari JSONB.
     *
     * <p><b>JSON yang rusak menghasilkan saringan KOSONG, tidak melempar.</b> Baris job yang
     * kolom saringannya cacat justru yang paling perlu terlihat di layar riwayat — owner harus
     * bisa melihatnya lalu membuat ulang. Pembaca yang ikut melempar akan menjatuhkan SELURUH
     * daftar riwayat pada satu baris yang jadi alasan daftar itu dibuka; aturan yang sama
     * dipakai peringkas payload di tab Sinkron mobile.</p>
     */
    public ReportExportFilters readFilters(String json) {
        if (json == null || json.isBlank()) {
            return ReportExportFilters.none();
        }
        try {
            return objectMapper.readValue(json, ReportExportFilters.class);
        } catch (JacksonException e) {
            log.warn("filters_json job ekspor tak bisa dibaca, dianggap tanpa saringan: {}",
                    e.getMessage());
            return ReportExportFilters.none();
        }
    }

    /** Serialisasi saringan; kegagalannya menjadi {@code null} — job tanpa saringan. */
    public String writeFilters(ReportExportFilters filters) {
        try {
            return objectMapper.writeValueAsString(filters);
        } catch (JacksonException e) {
            log.warn("Saringan ekspor gagal di-serialize, job disimpan tanpa saringan: {}",
                    e.getMessage());
            return null;
        }
    }
}
