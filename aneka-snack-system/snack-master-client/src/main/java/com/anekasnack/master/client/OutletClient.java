package com.anekasnack.master.client;

import java.util.Optional;
import java.util.UUID;

/**
 * Kontrak baca outlet untuk modul lain (stock/trip/sales) — mis. memeriksa
 * outlet ACTIVE sebelum transaksi (FR-MD-04). Outlet soft-deleted tidak
 * pernah dikembalikan.
 */
public interface OutletClient {

    Optional<OutletClientResponse> getOutlet(UUID outletId);
}
