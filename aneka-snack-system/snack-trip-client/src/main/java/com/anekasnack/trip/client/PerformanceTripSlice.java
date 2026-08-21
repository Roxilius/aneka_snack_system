package com.anekasnack.trip.client;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Satu baris trip pada layar performance sales (UC-O-23) — potret trip yang cukup untuk
 * merakit barisnya, tanpa membocorkan entity JPA.
 *
 * <p>Berbeda dari {@link TripClientResponse} yang menjawab "invoice ini dari trip mana":
 * di sini yang dibutuhkan justru waktu NYATA perjalanan ({@code actualStartAt} /
 * {@code actualEndAt}) beserta {@code createdTz}-nya, sedangkan {@code vanLocationId}
 * dan {@code plannedEndDate} tidak dipakai sama sekali. Menumpang record yang sudah ada
 * berarti salah satu dari keduanya membawa field yang tak pernah dibaca — dan field yang
 * tak pernah dibaca adalah field yang diam-diam salah diisi.</p>
 *
 * <p>{@code status} berupa String nama enum: {@code TripStatus} milik modul impl
 * {@code snack-trip}, dan membocorkannya berarti setiap pemanggil ikut memikul enum yang
 * bukan miliknya (alasan yang sama dengan {@code TripClientResponse.status}).</p>
 *
 * <p>{@code routeId} dikirim mentah, BUKAN nama rutenya: nama rute milik
 * {@code master.routes}, dan pemanggil yang melabelinya lewat {@code RouteClient} secara
 * batch. Modul trip tidak boleh ikut memanggil modul master demi satu kolom tampilan.</p>
 *
 * <p>{@code actualEndAt} {@code null} berarti trip BELUM selesai — bukan data hilang.</p>
 */
public record PerformanceTripSlice(UUID tripId, UUID routeId, String status,
                                   LocalDate plannedStartDate, Instant actualStartAt,
                                   Instant actualEndAt, String createdTz) {
}
