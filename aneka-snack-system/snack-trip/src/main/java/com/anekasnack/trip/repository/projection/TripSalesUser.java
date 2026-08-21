package com.anekasnack.trip.repository.projection;

import java.util.UUID;

/**
 * Pasangan trip → sales pemiliknya (constructor expression JPQL).
 *
 * <p>Ada supaya {@code TripPerformanceClient.salesUserIdByAllTrips} tidak perlu menarik
 * seluruh entity {@code Trip} hanya untuk membaca dua kolom: peta ini dibangun atas
 * SELURUH trip tanpa batas waktu (piutang adalah saldo), sehingga ia satu-satunya query
 * di modul ini yang tumbuh seiring umur sistem.</p>
 */
public record TripSalesUser(UUID tripId, UUID salesUserId) {
}
