package com.anekasnack.reporting.service;

import com.anekasnack.reporting.entity.AuditAction;
import com.anekasnack.reporting.model.AuditLogDetailResponse;
import com.anekasnack.reporting.model.AuditLogListResponse;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.UUID;

/** Baca jejak perubahan data sensitif (UC-O-24, FR-AUDIT-02/03). */
public interface AuditLogService {

    /**
     * Daftar berfilter; seluruh filter opsional.
     *
     * @param dateFrom tanggal awal INKLUSIF; {@code null} = tak dibatasi.
     * @param dateTo   tanggal akhir INKLUSIF — seluruh harinya ikut.
     */
    AuditLogListResponse list(String entityType, UUID entityId, AuditAction action, UUID userId,
                              LocalDate dateFrom, LocalDate dateTo, Pageable pageable);

    /** Satu baris beserta nilai sebelum &amp; sesudahnya; 404 bila tak ada. */
    AuditLogDetailResponse get(UUID id);
}
