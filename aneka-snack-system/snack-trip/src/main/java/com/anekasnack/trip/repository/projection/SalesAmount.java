package com.anekasnack.trip.repository.projection;

import java.util.UUID;

/**
 * Sebuah jumlah uang milik satu sales (constructor expression JPQL) — hasil
 * {@code group by sales_user_id}.
 *
 * <p>Sekeluarga dengan {@code TripAmount}, tapi dikelompokkan pada sumbu yang berbeda:
 * yang itu per trip, yang ini per orang. Sengaja dua record, bukan satu bernama
 * {@code IdAmount} — kunci yang salah dipasangkan tetap ter-compile bila tipenya sama,
 * dan {@code UUID} trip serta {@code UUID} user tak bisa dibedakan compiler.</p>
 *
 * <p>Sales tanpa biaya cukup absen dari hasil; pemanggil yang menerjemahkan absen
 * menjadi nol.</p>
 */
public record SalesAmount(UUID salesUserId, long amount) {
}
