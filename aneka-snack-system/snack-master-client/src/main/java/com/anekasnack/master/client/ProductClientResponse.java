package com.anekasnack.master.client;

import java.util.UUID;

/**
 * Potret produk untuk modul lain — record standalone, tidak membocorkan
 * entity JPA. Harga dalam Rupiah utuh (BIGINT → long, DB_SCHEMA §1).
 */
public record ProductClientResponse(
        UUID id,
        String sku,
        String name,
        long basePrice,
        int lowStockThreshold
) {
}
