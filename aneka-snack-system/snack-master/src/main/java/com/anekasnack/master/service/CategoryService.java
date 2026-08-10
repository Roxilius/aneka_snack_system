package com.anekasnack.master.service;

import com.anekasnack.master.model.CategoryRequest;
import com.anekasnack.master.model.CategoryResponse;
import com.anekasnack.common.web.PageResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/** Use case kategori produk (API_CONTRACT §4.3, FR-MD-01). */
public interface CategoryService {

    PageResponse<CategoryResponse> list(String search, Pageable pageable);

    /** Melabeli filter kategori yang URL-nya hanya menyimpan id. */
    CategoryResponse get(UUID id);

    CategoryResponse create(CategoryRequest request);

    CategoryResponse update(UUID id, CategoryRequest request);

    void delete(UUID id);
}
