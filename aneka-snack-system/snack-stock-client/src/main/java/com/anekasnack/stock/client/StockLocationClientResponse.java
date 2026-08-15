package com.anekasnack.stock.client;

import java.util.UUID;

/**
 * Lokasi stok sebagaimana dilihat modul LAIN — hanya yang dibutuhkan untuk memutuskan,
 * bukan seluruh isi entity {@code StockLocation}.
 *
 * <p>{@code metadata} sengaja TIDAK ikut. Isinya JSON bebas milik modul stok (mis. rincian
 * loket titip), dan membocorkannya membuat pemanggil mulai mengurainya sendiri — lalu
 * bentuk JSON itu tidak bisa lagi diubah tanpa memecahkan modul yang bahkan tidak
 * memilikinya.</p>
 *
 * @param ownerUserId diisi hanya bila {@code type == VAN}; null selain itu.
 */
public record StockLocationClientResponse(
        UUID id,
        StockLocationType type,
        String name,
        UUID ownerUserId,
        boolean isActive
) {
}
