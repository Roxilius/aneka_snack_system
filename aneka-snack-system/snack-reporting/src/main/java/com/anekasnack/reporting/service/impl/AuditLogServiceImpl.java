package com.anekasnack.reporting.service.impl;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.auth.client.UserClientResponse;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.reporting.entity.AuditAction;
import com.anekasnack.reporting.entity.AuditLog;
import com.anekasnack.reporting.model.AuditLogDetailResponse;
import com.anekasnack.reporting.model.AuditLogListResponse;
import com.anekasnack.reporting.model.AuditLogResponse;
import com.anekasnack.reporting.model.AuditLogRow;
import com.anekasnack.reporting.model.AuditRetentionResponse;
import com.anekasnack.reporting.model.SystemSettingResponse;
import com.anekasnack.reporting.repository.AuditLogRepository;
import com.anekasnack.reporting.service.AuditLogService;
import com.anekasnack.reporting.service.SystemSettingService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Pembaca {@code reporting.audit_logs} (UC-O-24).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AuditLogServiceImpl implements AuditLogService {

    /**
     * Retensi bawaan bila pengaturannya hilang atau tidak berupa angka.
     *
     * <p><b>Nilai dan aturannya WAJIB sama persis dengan {@code fn_cleanup_audit_logs()}</b>
     * (V016: {@code COALESCE(... value ~ '^[0-9]+$', 12)}). Bila keduanya berbeda, layar
     * menyatakan batas retensi yang tidak dipatuhi penyapunya — keterangan yang salah
     * justru pada satu-satunya hal yang diminta dinyatakan eksplisit oleh skenario E1.
     */
    private static final int DEFAULT_RETENTION_MONTHS = 12;
    private static final String RETENTION_KEY = "audit_log_retention_months";

    private final AuditLogRepository auditLogRepository;
    private final SystemSettingService systemSettingService;
    private final UserClient userClient;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional(readOnly = true)
    public AuditLogListResponse list(String entityType, UUID entityId, AuditAction action,
                                     UUID userId, LocalDate dateFrom, LocalDate dateTo,
                                     Pageable pageable) {
        Page<AuditLogRow> page = auditLogRepository.search(
                blankToNull(entityType), entityId, action, userId,
                startOfDay(dateFrom), startOfNextDay(dateTo), pageable);

        Map<UUID, String> names = userNames(page.getContent().stream().map(AuditLogRow::userId).toList());
        List<AuditLogResponse> content = page.getContent().stream()
                .map(row -> new AuditLogResponse(row.id(), row.createdAt(), row.userId(),
                        row.userId() == null ? null : names.get(row.userId()),
                        row.action().name(), row.entityType(), row.entityId(), row.summary()))
                .toList();

        PageResponse.Metadata metadata = PageResponses.from(page).metadata();
        return new AuditLogListResponse(content, metadata, retention());
    }

    @Override
    @Transactional(readOnly = true)
    public AuditLogDetailResponse get(UUID id) {
        AuditLog entry = auditLogRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Catatan audit tidak ditemukan"));

        return new AuditLogDetailResponse(entry.getId(), entry.getCreatedAt(), entry.getUserId(),
                entry.getUserId() == null ? null : userNames(List.of(entry.getUserId())).get(entry.getUserId()),
                entry.getAction().name(), entry.getEntityType(), entry.getEntityId(),
                entry.getSummary(), entry.getIpAddress(), entry.getUserAgent(),
                parseJson(entry.getBeforeJson()), parseJson(entry.getAfterJson()));
    }

    /**
     * Satu panggilan batch untuk seluruh halaman — memanggil {@code getUser} per baris
     * menghasilkan N+1 query yang baru terasa setelah tabelnya menumpuk.
     *
     * <p>Akun ter-soft-delete tetap dikembalikan {@code UserClient}, dan itu justru yang
     * dibutuhkan di sini: jejak perubahan yang dibuat staf yang sudah keluar tidak boleh
     * kehilangan namanya.
     */
    private Map<UUID, String> userNames(List<UUID> userIds) {
        Set<UUID> ids = userIds.stream().filter(Objects::nonNull).collect(Collectors.toCollection(HashSet::new));
        if (ids.isEmpty()) {
            return Map.of();
        }
        return userClient.getUsers(ids).stream()
                .collect(Collectors.toMap(UserClientResponse::id, UserClientResponse::fullName, (a, b) -> a));
    }

    private AuditRetentionResponse retention() {
        int months = readRetentionMonths();
        return new AuditRetentionResponse(months,
                LocalDateTime.now(ZoneOffset.UTC).minusMonths(months));
    }

    private int readRetentionMonths() {
        try {
            return systemSettingService.list(null).stream()
                    .filter(s -> RETENTION_KEY.equals(s.key()))
                    .map(SystemSettingResponse::value)
                    .filter(v -> v != null && v.matches("^[0-9]+$"))
                    .map(Integer::parseInt)
                    .filter(v -> v > 0)
                    .findFirst()
                    .orElse(DEFAULT_RETENTION_MONTHS);
        } catch (RuntimeException e) {
            // Kebijakan retensi yang tak terbaca tidak boleh menjatuhkan daftarnya —
            // yang hilang cuma ketepatan keterangannya.
            log.warn("Gagal membaca {}; memakai bawaan {} bulan", RETENTION_KEY, DEFAULT_RETENTION_MONTHS, e);
            return DEFAULT_RETENTION_MONTHS;
        }
    }

    /**
     * Baris lama yang bentuknya tak lagi terbaca mengembalikan {@code null}, bukan
     * melempar: jejak audit adalah tabel append-only berumur setahun, dan satu baris
     * dari dialek lama tidak boleh membuat endpointnya membalas 500.
     */
    private Map<String, Object> parseJson(String json) {
        if (json == null || json.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() { });
        } catch (RuntimeException e) {
            log.warn("Potret audit tak bisa dibaca sebagai objek JSON", e);
            return null;
        }
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    private static LocalDateTime startOfDay(LocalDate date) {
        return date == null ? null : date.atStartOfDay();
    }

    /** Batas ATAS eksklusif — lihat catatan {@code dateTo} di repository. */
    private static LocalDateTime startOfNextDay(LocalDate date) {
        return date == null ? null : date.plusDays(1).atStartOfDay();
    }
}
