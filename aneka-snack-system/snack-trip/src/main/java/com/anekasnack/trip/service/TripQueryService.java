package com.anekasnack.trip.service;

import com.anekasnack.trip.client.TripClient;

/**
 * Sisi BACA domain trip yang dipakai modul lain — impl kontrak {@link TripClient};
 * pola yang sama dengan {@code UserService extends UserClient} (snack-auth) dan
 * {@code OutletService extends OutletClient} (snack-master).
 *
 * <p>Sengaja terpisah dari (calon) {@code TripService} yang akan memegang sisi TULIS
 * trip: yang di sini hanya melayani pertanyaan modul tetangga, dan memisahkannya
 * membuat jelas bagian mana yang terikat kontrak publik.</p>
 */
public interface TripQueryService extends TripClient {
}
