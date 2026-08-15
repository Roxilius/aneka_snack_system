package com.anekasnack.master.client;

import java.util.UUID;

/**
 * Satu perhentian dalam rute, berikut urutan kunjungannya.
 *
 * <p>{@code sequenceOrder} ikut karena inilah yang membedakan daftar ini dari sekadar
 * kumpulan outlet: monitor trip menyusunnya sebagai urutan perjalanan, dan urutan yang
 * hilang membuat "outlet ke-3 dari 8" mustahil dihitung.</p>
 */
public record RouteOutletClientResponse(
        UUID outletId,
        String outletName,
        int sequenceOrder
) {
}
