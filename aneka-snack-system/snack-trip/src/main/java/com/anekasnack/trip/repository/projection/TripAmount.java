package com.anekasnack.trip.repository.projection;

import java.util.UUID;

/**
 * Sebuah jumlah uang milik satu trip (constructor expression JPQL) — hasil
 * {@code group by trip_id}.
 *
 * <p>Trip tanpa baris cukup absen dari hasil; pemanggil yang menerjemahkan absen
 * menjadi nol. Pola yang sama dipakai {@code RouteTripCount}.</p>
 */
public record TripAmount(UUID tripId, long amount) {
}
