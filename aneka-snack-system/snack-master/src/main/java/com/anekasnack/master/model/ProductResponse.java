package com.anekasnack.master.model;

import java.util.UUID;

/**
 * Response produk, termasuk categoryName hasil join (API_CONTRACT §4.4).
 *
 * <p>{@code description} ikut dikirim: tanpanya form "Ubah produk" di web tidak punya
 * cara mengisi ulang deskripsi lama, sehingga menyimpan form berisiko mengosongkannya
 * tanpa disadari pengguna.</p>
 */
public record ProductResponse(
        UUID id,
        String sku,
        String name,
        UUID categoryId,
        String categoryName,
        long basePrice,
        String unit,
        int lowStockThreshold,
        boolean isActive,
        String description
) {
}
