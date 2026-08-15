package com.anekasnack.stock.model;

import com.anekasnack.stock.client.StockLocationType;

import java.util.UUID;

/**
 * Response GET /stock/locations (API_CONTRACT §5.5).
 *
 * <p>{@code metadata} tidak ikut: satu-satunya pemakainya adalah lokasi titip, isinya JSON
 * bebas, dan layar mana pun yang menampilkannya akan mulai bergantung pada bentuk yang
 * sengaja dibiarkan bebas.</p>
 *
 * @param ownerUserId hanya terisi bila {@code type == VAN} — sales pemilik van itu.
 */
public record StockLocationResponse(
        UUID id,
        StockLocationType type,
        String name,
        UUID ownerUserId,
        boolean isActive
) {
}
