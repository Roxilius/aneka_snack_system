package com.anekasnack.reporting.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.reporting.entity.ReportExport;
import com.anekasnack.reporting.entity.ReportExportStatus;
import com.anekasnack.reporting.entity.ReportType;
import com.anekasnack.reporting.model.CreateReportExportRequest;
import com.anekasnack.reporting.model.ReportExportFile;
import com.anekasnack.reporting.model.ReportExportResponse;
import com.anekasnack.reporting.repository.ReportExportRepository;
import com.anekasnack.reporting.repository.projection.ReportExportView;
import com.anekasnack.reporting.service.ReportExportService;
import com.anekasnack.reporting.service.export.ReportExportLimits;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

/**
 * Ekspor laporan — sisi HTTP (UC-O-26 §19).
 *
 * <p><b>Tidak merakit apa pun.</b> {@link #create} menuliskan baris {@code PENDING} lalu
 * selesai; perakitannya milik {@code ReportExportRunner} yang dipanggil poller. Pemisahan itu
 * yang membuat permintaan HTTP tidak menahan owner selama berkas dirakit.</p>
 */
@Service
@RequiredArgsConstructor
public class ReportExportServiceImpl implements ReportExportService {

    private final ReportExportRepository repository;
    private final ReportExportMapper mapper;

    @Override
    @Transactional
    public ReportExportResponse create(CreateReportExportRequest request, UUID requestedByUserId) {
        LocalDate dateTo = request.dateTo();
        // Aging adalah SALDO: layar hanya menawarkan satu tanggal, dan job menyimpan kedua
        // kolomnya sama supaya seluruh baris riwayat punya bentuk yang sama. Diseragamkan DI
        // SINI, bukan diserahkan ke klien — klien yang lupa akan menerbitkan job ber-rentang
        // yang lalu dipajang riwayat sebagai periode yang tidak pernah dipakai perakitnya.
        LocalDate dateFrom = request.reportType() == ReportType.RECEIVABLE_AGING
                ? dateTo
                : request.dateFrom();

        validateRange(dateFrom, dateTo);

        ReportExport job = new ReportExport();
        job.setReportType(request.reportType());
        job.setFormat(request.format());
        job.setStatus(ReportExportStatus.PENDING);
        job.setDateFrom(dateFrom);
        job.setDateTo(dateTo);
        job.setFiltersJson(mapper.writeFilters(request.toFilters()));
        job.setRequestedByUserId(requestedByUserId);

        return mapper.toResponse(repository.save(job));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ReportExportResponse> list(UUID requestedByUserId, Pageable pageable) {
        // Projection, BUKAN entity: entity membawa byte berkasnya, dan layar riwayat menyegar
        // diri tiap sepuluh detik. Lihat catatan di ReportExportView.
        return PageResponses.from(
                repository.findAllByRequestedByUserId(requestedByUserId, pageable)
                        .map(mapper::toResponse));
    }

    @Override
    @Transactional(readOnly = true)
    public ReportExportResponse get(UUID id, UUID requestedByUserId) {
        return mapper.toResponse(requireOwned(id, requestedByUserId));
    }

    @Override
    @Transactional(readOnly = true)
    public ReportExportFile download(UUID id, UUID requestedByUserId) {
        ReportExportView job = requireOwned(id, requestedByUserId);

        if (job.getStatus() != ReportExportStatus.SUCCEEDED) {
            // 409, bukan 404: jobnya ADA dan permintaannya akan sah beberapa detik lagi.
            // 404 akan membuat layar melaporkan berkas yang hilang untuk sesuatu yang justru
            // sedang dibuat.
            throw new BusinessException(ErrorCode.REPORT_EXPORT_NOT_READY);
        }

        byte[] content = repository.findFileContentById(id);
        if (content == null || content.length == 0) {
            // 410, bukan 404 — dan pembedaan itu yang penting: ekspornya BENAR-BENAR pernah
            // ada, dan owner yang membaca "tidak ditemukan" untuk baris yang jelas berdiri di
            // riwayatnya akan menyimpulkan layarnya berbohong.
            throw new BusinessException(ErrorCode.REPORT_EXPORT_FILE_EXPIRED);
        }
        return new ReportExportFile(job.getFileName(), job.getFormat().contentType(), content);
    }

    /**
     * Job milik pemanggil, atau 404.
     *
     * <p>404 untuk job orang lain, sengaja bukan 403: 403 mengonfirmasi bahwa id itu ADA, dan
     * id ekspor laporan keuangan tidak perlu bisa dikonfirmasi keberadaannya oleh orang yang
     * tak berhak membacanya.</p>
     */
    private ReportExportView requireOwned(UUID id, UUID requestedByUserId) {
        return repository.findByIdAndRequestedByUserId(id, requestedByUserId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Ekspor laporan tidak ditemukan"));
    }

    private void validateRange(LocalDate dateFrom, LocalDate dateTo) {
        if (dateTo.isBefore(dateFrom)) {
            // VALIDATION_FAILED, sengaja tanpa kode sendiri: bentuk inilah yang dibaca form di
            // layar sebagai pesan per-field, dan kode tersendiri hanya akan memberi kalimat
            // yang tak menempel pada isian mana pun.
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Tanggal akhir tidak boleh lebih awal daripada tanggal mulai");
        }
        long days = ChronoUnit.DAYS.between(dateFrom, dateTo) + 1;
        if (days > ReportExportLimits.MAX_EXPORT_DAYS) {
            // Ditolak SEBELUM job lahir: owner tahu seketika alih-alih menunggu berkas yang
            // tak akan pernah datang.
            throw new BusinessException(ErrorCode.REPORT_EXPORT_PERIOD_TOO_LONG,
                    "Periode ekspor " + days + " hari, melebihi batas "
                            + ReportExportLimits.MAX_EXPORT_DAYS + " hari");
        }
    }
}
