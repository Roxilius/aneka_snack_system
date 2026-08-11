package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.ActivityStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Kunjungan sales ke outlet (API_CONTRACT §7).
 *
 * <p>{@code outletName} dan {@code salesUserName} adalah hasil pelabelan lintas modul —
 * FK-nya UUID polos (PDD §2.4.2), jadi keduanya diisi service lewat {@code OutletClient}
 * dan {@code UserClient}, bukan lewat join. Tanpa itu riwayat kunjungan hanya bisa
 * memajang UUID, yang tidak memberi tahu owner apa pun.</p>
 *
 * <p>{@code photos} ikut dibawa karena foto ADALAH inti buktinya: kunjungan tanpa foto
 * dan kunjungan berfoto adalah dua hal berbeda bagi owner yang memeriksa kerja sales.
 * Memanggil endpoint terpisah per baris berarti N+1 permintaan dari layar.</p>
 */
public record ActivityResponse(
        UUID id,
        UUID tripId,
        UUID outletId,
        String outletName,
        UUID salesUserId,
        /** Nama sales; {@code null} bila usernya sudah tak bisa ditemukan sama sekali. */
        String salesUserName,
        ActivityStatus status,
        LocalDateTime checkInAt,
        BigDecimal checkInLat,
        BigDecimal checkInLng,
        LocalDateTime completedAt,
        LocalDateTime canceledAt,
        String cancelReason,
        String notes,
        List<ActivityPhotoResponse> photos,
        /**
         * Zona (id IANA) tempat kunjungan dicatat; {@code checkInAt} di atasnya UTC.
         * Klien menampilkan {@code checkInAt} MEMAKAI zona ini, bukan memaksanya ke WIB.
         */
        String createdTz
) {
}
