package com.anekasnack.trip.client;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Potret trip untuk modul lain — record standalone, tidak membocorkan entity JPA.
 *
 * <p>{@code status} berupa String nama enum ({@code PLANNED}/{@code IN_PROGRESS}/
 * {@code CLOSED}): {@code TripStatus} milik modul impl {@code snack-trip}, dan
 * membocorkannya berarti setiap pemanggil ikut memikul enum yang bukan miliknya. Pola
 * yang sama dipakai {@code OutletClientResponse.status}.</p>
 *
 * <p>{@code vanLocationId} ikut karena modul sales membutuhkannya: setiap penjualan
 * mengeluarkan barang DARI van trip ini, dan tanpa id-nya modul itu harus menebak lokasi
 * mana yang dimaksud.</p>
 */
public record TripClientResponse(
        UUID id,
        UUID routeId,
        UUID salesUserId,
        UUID vanLocationId,
        String status,
        LocalDate plannedStartDate,
        LocalDate plannedEndDate
) {
}
