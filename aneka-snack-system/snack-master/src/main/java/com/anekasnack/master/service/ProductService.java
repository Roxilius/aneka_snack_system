package com.anekasnack.master.service;

import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.model.ProductRequest;
import com.anekasnack.master.model.ProductResponse;
import com.anekasnack.common.web.PageResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/**
 * Use case produk (API_CONTRACT §4.4, FR-MD-02) sekaligus impl kontrak
 * lintas modul {@link ProductClient} (pola DocumentNumberClient).
 */
public interface ProductService extends ProductClient {

    PageResponse<ProductResponse> list(UUID categoryId, String search, Boolean isActive,
                                       Pageable pageable);

    /** Detail satu produk — termasuk description, yang tidak ikut di daftar. */
    ProductResponse get(UUID id);

    ProductResponse create(ProductRequest request);

    ProductResponse update(UUID id, ProductRequest request);

    /** Aktif/nonaktifkan tanpa menyentuh field lain (PATCH /products/{id}/status). */
    ProductResponse updateStatus(UUID id, boolean isActive);

    void delete(UUID id);
}
