package com.anekasnack.reporting.model;

import com.anekasnack.reporting.entity.ReportFormat;
import com.anekasnack.reporting.entity.ReportType;
import jakarta.validation.constraints.NotNull;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Permintaan membuat job ekspor (UC-O-26 §19).
 *
 * <p><b>Yang dibalas endpoint ini adalah JOB, bukan berkas.</b> Perakitannya berjalan di
 * latar dan layar riwayat yang menunggunya — permintaan HTTP yang menahan sampai berkasnya
 * jadi akan kehabisan waktu tepat pada periode terpanjang, yakni permintaan yang paling
 * berharga.</p>
 *
 * <p><b>Untuk {@code RECEIVABLE_AGING}, {@code dateFrom} DIABAIKAN</b> dan diisi sama dengan
 * {@code dateTo} oleh service. Aging adalah SALDO: saldo historis tak bisa direkonstruksi dari
 * skema penjualan, jadi layar hanya menawarkan satu tanggal untuk jenis itu. Keduanya tetap
 * wajib di sini supaya seluruh jenis punya bentuk permintaan yang sama.</p>
 *
 * <p>Rentang terbalik ({@code dateTo < dateFrom}) sengaja TIDAK dapat kode error sendiri: ia
 * {@code VALIDATION_FAILED} ber-peta field, sebab itulah bentuk yang dibaca form di layar.
 * Rentang yang terlalu panjang beda urusan — ia batas ukuran, bukan bentuk isian, dan dijawab
 * {@code REPORT_EXPORT_PERIOD_TOO_LONG}.</p>
 */
public record CreateReportExportRequest(

        @NotNull(message = "Jenis laporan wajib dipilih")
        ReportType reportType,

        @NotNull(message = "Format berkas wajib dipilih")
        ReportFormat format,

        @NotNull(message = "Tanggal mulai wajib diisi")
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        LocalDate dateFrom,

        @NotNull(message = "Tanggal akhir wajib diisi")
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        LocalDate dateTo,

        // ── Saringan opsional; mana yang relevan ditentukan jenis laporannya ──
        UUID outletId,
        UUID salesUserId,
        UUID productId,
        UUID categoryId,
        UUID locationId,
        String movementType,
        String focReason,
        List<String> invoiceStatuses) {

    /** Bentuk yang disimpan ke {@code filters_json} — periode tidak ikut, ia punya kolomnya. */
    public ReportExportFilters toFilters() {
        return new ReportExportFilters(outletId, salesUserId, productId, categoryId,
                locationId, movementType, focReason, invoiceStatuses);
    }
}
