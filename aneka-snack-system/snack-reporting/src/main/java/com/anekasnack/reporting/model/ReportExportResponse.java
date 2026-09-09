package com.anekasnack.reporting.model;

import com.anekasnack.reporting.entity.ReportExportStatus;
import com.anekasnack.reporting.entity.ReportFormat;
import com.anekasnack.reporting.entity.ReportType;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Satu job ekspor di wire (UC-O-26 §19).
 *
 * @param rowCount     {@code null} selagi belum selesai. {@code 0} adalah hasil yang SAH —
 *                     periode kosong (E1): berkasnya tetap dibuat dan berisi keterangan
 *                     bahwa periodenya kosong. Layar menampilkannya sebagai "Siap · tidak ada
 *                     data pada periode ini", BUKAN sebagai kegagalan.
 * @param errorCode    kode katalog §16.2, bukan kalimat bebas — layar yang memetakannya ke
 *                     pesan berbahasa Indonesia, sehingga pesan yang sama tak ditulis dua kali
 *                     di dua sisi.
 * @param downloadable dihitung SERVER, sengaja tidak diserahkan ke layar untuk disimpulkan
 *                     dari {@code status}: berkas yang sudah disapu cleanup tetap
 *                     {@code SUCCEEDED}, dan tombol unduh yang hanya melihat status akan
 *                     menawarkan berkas yang tidak ada lagi.
 * @param expiresAt    kapan berkasnya disapu; {@code null} bila belum selesai atau gagal.
 */
public record ReportExportResponse(
        UUID id,
        ReportType reportType,
        ReportFormat format,
        ReportExportStatus status,
        LocalDate dateFrom,
        LocalDate dateTo,
        ReportExportFilters filters,
        Integer rowCount,
        String fileName,
        Integer fileSizeBytes,
        String errorCode,
        String errorMessage,
        boolean downloadable,
        LocalDateTime startedAt,
        LocalDateTime finishedAt,
        LocalDateTime expiresAt,
        LocalDateTime createdAt) {
}
