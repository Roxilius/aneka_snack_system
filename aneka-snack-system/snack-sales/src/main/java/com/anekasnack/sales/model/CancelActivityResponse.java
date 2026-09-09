package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.ActivityStatus;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Jawaban POST /activities/{id}/cancel (API_CONTRACT §7.4).
 *
 * <p><b>Sengaja bukan {@code ActivityResponse} yang lengkap.</b> Yang berubah hanya ketiga
 * field ini, dan bentuk penuhnya menuntut pelabelan outlet &amp; sales lewat dua klien lintas
 * modul — pemanggilan yang seluruh hasilnya dibuang klien, pada jalur yang justru paling
 * mungkin dijalankan dengan sinyal seadanya. Perangkat yang butuh baris kunjungan yang utuh
 * menariknya lewat {@code GET /activities} seperti biasa.</p>
 *
 * <p>{@code status} selalu {@link ActivityStatus#CANCELED}; ia tetap dikirim supaya klien
 * tidak perlu mengarangnya sendiri saat menulis balik ke cache lokalnya.</p>
 */
public record CancelActivityResponse(
        UUID id,
        ActivityStatus status,
        LocalDateTime canceledAt
) {
}
