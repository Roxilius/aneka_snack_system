package com.anekasnack.master.model;

import java.util.UUID;

/**
 * Response provinsi (API_CONTRACT §4.8).
 *
 * <p>{@code isActive} sengaja TIDAK dikirim: endpoint list hanya mengembalikan yang
 * aktif, dan jalur label ({@code GET /provinces/{id}}) memang harus tetap melabeli
 * provinsi nonaktif yang masih menempel di outlet lama — field itu tak punya pembaca.</p>
 */
public record ProvinceResponse(
        UUID id,
        String code,
        String name
) {
}
