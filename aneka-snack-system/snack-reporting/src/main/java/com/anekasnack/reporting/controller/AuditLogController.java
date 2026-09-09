package com.anekasnack.reporting.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.reporting.entity.AuditAction;
import com.anekasnack.reporting.model.AuditLogDetailResponse;
import com.anekasnack.reporting.model.AuditLogListResponse;
import com.anekasnack.reporting.service.AuditLogService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Audit log viewer (UC-O-24, API_CONTRACT §20).
 *
 * <p><b>Dua endpoint, bukan satu.</b> Daftar sengaja tidak membawa {@code before}/
 * {@code after}: keduanya kolom JSONB yang panjangnya tak terbatas, dan satu halaman
 * berisi 20 baris akan menyeret 40 blok JSON yang hanya dibaca bila owner membuka salah
 * satunya. Detailnya diambil saat dialog dibuka.
 *
 * <p><b>Tanpa {@code @ParameterObject}</b> — springdoc bukan dependensi modul ini; lihat
 * catatan yang sama di {@code ReportExportController}.
 */
@RestController
@RequestMapping("/api/audit-logs")
@RequiredArgsConstructor
public class AuditLogController {

    private final AuditLogService auditLogService;

    @GetMapping
    @PreAuthorize("hasAuthority('audit_log:view')")
    public ApiResponse<AuditLogListResponse> list(
            @RequestParam(required = false) String entityType,
            @RequestParam(required = false) UUID entityId,
            @RequestParam(required = false) AuditAction action,
            @RequestParam(required = false) UUID userId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateTo,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(
                auditLogService.list(entityType, entityId, action, userId, dateFrom, dateTo, pageable),
                "Operation successful", http.getRequestURI());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('audit_log:view')")
    public ApiResponse<AuditLogDetailResponse> get(@PathVariable UUID id, HttpServletRequest http) {
        return ApiResponse.ok(auditLogService.get(id), "Operation successful", http.getRequestURI());
    }
}
