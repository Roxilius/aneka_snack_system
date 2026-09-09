package com.anekasnack.reporting.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.reporting.model.CreateReportExportRequest;
import com.anekasnack.reporting.model.ReportExportFile;
import com.anekasnack.reporting.model.ReportExportResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/**
 * Ekspor laporan (UC-O-26, API_CONTRACT §19).
 *
 * <p><b>Service ini TIDAK merakit berkas.</b> {@link #create} hanya menuliskan baris job
 * berstatus {@code PENDING} lalu mengembalikannya; perakitannya dikerjakan poller latar
 * ({@code ReportExportPollerJob} → {@code ReportExportRunner}). Pemisahan itu yang membuat
 * permintaan HTTP tidak menahan owner selama berkas dirakit — dan permintaan yang menahan akan
 * kehabisan waktu tepat pada periode terpanjang, yakni permintaan yang paling berharga.</p>
 *
 * <p><b>Seluruh method berlingkup PEMILIK.</b> Job milik orang lain dibalas 404, bukan 403 —
 * 403 mengonfirmasi bahwa id itu ada, dan id ekspor laporan keuangan tidak perlu bisa
 * dikonfirmasi keberadaannya oleh orang yang tak berhak membacanya.</p>
 */
public interface ReportExportService {

    /**
     * Buat job baru. Menolak sebelum job lahir bila rentangnya terbalik
     * ({@code VALIDATION_FAILED}) atau terlalu panjang
     * ({@code REPORT_EXPORT_PERIOD_TOO_LONG}) — owner tahu seketika alih-alih menunggu berkas
     * yang tak akan datang.
     */
    ReportExportResponse create(CreateReportExportRequest request, UUID requestedByUserId);

    PageResponse<ReportExportResponse> list(UUID requestedByUserId, Pageable pageable);

    ReportExportResponse get(UUID id, UUID requestedByUserId);

    /**
     * Berkas beserta nama & tipe kontennya.
     *
     * @throws com.anekasnack.common.exception.ResourceNotFoundException bila job tak ada atau
     *         bukan milik pemanggil.
     * @throws com.anekasnack.common.exception.BusinessException 409 {@code REPORT_EXPORT_NOT_READY}
     *         bila masih dirakit, 410 {@code REPORT_EXPORT_FILE_EXPIRED} bila berkasnya sudah
     *         disapu cleanup. Pembedaan ketiganya penting: owner yang membaca "tidak ditemukan"
     *         untuk ekspor yang jelas ada di riwayatnya akan menyimpulkan layarnya berbohong.
     */
    ReportExportFile download(UUID id, UUID requestedByUserId);
}
