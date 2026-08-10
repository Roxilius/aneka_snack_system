package com.anekasnack.master.model;

import jakarta.validation.constraints.NotNull;

/**
 * Request PATCH /products/{id}/status (API_CONTRACT §4.4).
 *
 * <p>Endpoint terpisah, BUKAN field di {@link ProductRequest}: mengubah status adalah
 * aksi satu klik dari daftar produk, dan memaksanya mengirim seluruh body produk membuka
 * peluang menimpa harga atau ambang stok dengan nilai basi yang kebetulan ada di layar.</p>
 */
public record UpdateProductStatusRequest(
        @NotNull Boolean isActive
) {
}
