package com.anekasnack.master.controller;

import com.anekasnack.master.model.CategoryRequest;
import com.anekasnack.master.model.CategoryResponse;
import com.anekasnack.master.service.CategoryService;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Endpoint kategori (API_CONTRACT §4.3). Tanpa try-catch: exception dipetakan
 * terpusat oleh GlobalExceptionHandler (snack-platform).
 *
 * <p>Dijaga keluarga {@code category:*} SENDIRI sejak V003 §9.11. Sebelumnya mutasinya
 * menumpang {@code product:*} sementara kedua endpoint BACA-nya tidak dijaga sama sekali —
 * satu-satunya master data dalam keadaan itu. Alasan pemisahannya sama persis dengan yang
 * sudah membuat {@code price_code:*} berdiri sendiri: kategori memasok awalan kode SKU dan
 * menentukan pengelompokan katalog, jadi siapa yang boleh mengubahnya adalah pertanyaan
 * tersendiri, bukan akibat sampingan dari izin produk.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/categories")
@RequiredArgsConstructor
public class CategoryController {

    private final CategoryService categoryService;

    @GetMapping
    @PreAuthorize("hasAuthority('category:read')")
    public ApiResponse<PageResponse<CategoryResponse>> list(
            @RequestParam(required = false) String search,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable, HttpServletRequest http) {
        return ApiResponse.ok(categoryService.list(search, pageable),
                "Operation successful", http.getRequestURI());
    }

    /** Melabeli filter kategori yang URL-nya hanya menyimpan id (dropdown cari-di-server). */
    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('category:read')")
    public ApiResponse<CategoryResponse> get(@PathVariable UUID id, HttpServletRequest http) {
        return ApiResponse.ok(categoryService.get(id), "Operation successful", http.getRequestURI());
    }

    @PostMapping
    @PreAuthorize("hasAuthority('category:create')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CategoryResponse> create(@Valid @RequestBody CategoryRequest request,
                                                HttpServletRequest http) {
        return ApiResponse.created(categoryService.create(request),
                "Kategori berhasil dibuat", http.getRequestURI());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('category:update')")
    public ApiResponse<CategoryResponse> update(@PathVariable UUID id,
                                                @Valid @RequestBody CategoryRequest request,
                                                HttpServletRequest http) {
        return ApiResponse.ok(categoryService.update(id, request),
                "Kategori berhasil diubah", http.getRequestURI());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('category:delete')")
    public ApiResponse<Void> delete(@PathVariable UUID id, HttpServletRequest http) {
        categoryService.delete(id);
        return ApiResponse.ok(null, "Kategori berhasil dihapus", http.getRequestURI());
    }
}
