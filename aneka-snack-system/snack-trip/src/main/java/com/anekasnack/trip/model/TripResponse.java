package com.anekasnack.trip.model;

import com.anekasnack.trip.entity.TripStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Response trip untuk list &amp; create (API_CONTRACT §6.1).
 *
 * <p>{@code routeName} dan {@code salesUserName} dilengkapi lewat {@code RouteClient} /
 * {@code UserClient} secara BATCH — sekali untuk seluruh halaman, bukan sekali per baris.
 * Keduanya boleh null bila rujukannya sudah tidak ada; layar menampilkan id-nya sebagai
 * cadangan alih-alih baris kosong.</p>
 *
 * @param createdTz zona (id IANA) tempat trip dibuat; kolom waktu di atasnya UTC.
 *                  Klien menampilkannya MEMAKAI zona ini, bukan memaksanya ke WIB.
 */
public record TripResponse(
        UUID id,
        UUID routeId,
        String routeName,
        UUID salesUserId,
        String salesUserName,
        UUID vanLocationId,
        TripStatus status,
        LocalDate plannedStartDate,
        LocalDate plannedEndDate,
        LocalDateTime actualStartAt,
        LocalDateTime actualEndAt,
        String notes,
        String createdTz
) {
}
