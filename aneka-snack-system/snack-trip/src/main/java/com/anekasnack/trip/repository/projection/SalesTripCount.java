package com.anekasnack.trip.repository.projection;

import java.util.UUID;

/**
 * Jumlah trip milik satu sales (constructor expression JPQL) — hasil
 * {@code group by sales_user_id}.
 *
 * <p>Sales tanpa trip pada periode itu cukup absen dari hasil; pemanggil yang
 * menerjemahkan absen menjadi nol. Pola yang sama dipakai {@code RouteTripCount}.</p>
 */
public record SalesTripCount(UUID salesUserId, long total) {
}
