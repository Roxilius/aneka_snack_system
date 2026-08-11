package com.anekasnack.master.client;

import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Kontrak baca outlet untuk modul lain (stock/trip/sales/reporting) — mis. memeriksa
 * outlet ACTIVE sebelum transaksi (FR-MD-04). Outlet soft-deleted tidak
 * pernah dikembalikan.
 */
public interface OutletClient {

    Optional<OutletClientResponse> getOutlet(UUID outletId);

    /**
     * Ambil banyak outlet sekaligus (anti N+1 lintas modul) — dipakai reporting saat
     * mengisi outletName sedaftar "Transaksi Terakhir" pada dashboard owner. Kunci map =
     * outletId; outlet soft-deleted atau id tak dikenal tidak muncul di map (pemanggil
     * memperlakukannya sebagai tak ada). Pola yang sama dengan
     * {@code ProductClient.getProducts}.
     */
    Map<UUID, OutletClientResponse> getOutlets(Collection<UUID> outletIds);
}
