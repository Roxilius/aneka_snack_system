package com.anekasnack.trip.client;

import java.time.Instant;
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
 *
 * @param actualStartAt momen trip BENAR-BENAR berangkat — {@code null} selama statusnya
 *                      masih {@code PLANNED}. Ditambahkan 15 Agu 2026 untuk jendela
 *                      {@code ?period=trip} pada dashboard sales (§14.3): "sepanjang trip
 *                      ini" harus dihitung dari saat van dimuat, bukan dari tanggal
 *                      RENCANA — trip yang berangkat terlambat dua hari akan memuat dua
 *                      hari kosong sebagai bagian dari capaiannya bila yang dipakai
 *                      {@code plannedStartDate}. {@link Instant}, bukan
 *                      {@code LocalDateTime}: kolomnya menyimpan jam dinding UTC, dan
 *                      bentuk yang membawa momennya sendiri tidak bisa salah ditafsirkan
 *                      pemanggil yang menghitung batas harinya di WIB.
 */
public record TripClientResponse(
        UUID id,
        UUID routeId,
        UUID salesUserId,
        UUID vanLocationId,
        String status,
        LocalDate plannedStartDate,
        LocalDate plannedEndDate,
        Instant actualStartAt
) {
}
