package com.anekasnack.reporting.model;

import com.anekasnack.common.web.PageResponse;

import java.util.List;

/**
 * Amplop GET /audit-logs — daftar, metadata paginasi, dan kebijakan retensi berdampingan
 * (API_CONTRACT §20.1).
 *
 * <p><b>Kenapa bukan {@code PageResponse<AuditLogResponse>} polos.</b> {@code retention}
 * bukan properti halaman — ia tidak berubah saat owner berpindah halaman — sementara
 * record {@code PageResponse} hanya mengenal {@code content} + {@code metadata}. Bentuk
 * "halaman plus satu field" sudah jadi preseden repo ({@code ReceivableAgingPage},
 * {@code FocListResponse}), jadi klien tidak menemui amplop yang belum pernah dilihatnya.
 *
 * <p>Retensi ikut di SETIAP balasan, bukan endpoint terpisah: layar membutuhkannya persis
 * ketika ia memajang hasil filter tanggal, dan permintaan kedua yang gagal akan membuat
 * peringatan E1 hilang tanpa ada yang menyadarinya.
 */
public record AuditLogListResponse(
        List<AuditLogResponse> content,
        PageResponse.Metadata metadata,
        AuditRetentionResponse retention
) {
}
