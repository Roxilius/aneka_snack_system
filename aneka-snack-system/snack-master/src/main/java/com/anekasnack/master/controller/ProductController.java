package com.anekasnack.master.controller;

import com.anekasnack.master.model.ProductRequest;
import com.anekasnack.master.model.ProductResponse;
import com.anekasnack.master.model.UpdateProductStatusRequest;
import com.anekasnack.master.service.ProductService;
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
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/** Endpoint produk (API_CONTRACT §4.4), dijaga izin product:*. */
@Slf4j
@RestController
@RequestMapping("/api/products")
@RequiredArgsConstructor 
public class ProductController {

    private final ProductService productService;

    @GetMapping
    @PreAuthorize("hasAuthority('product:read')")
    public ApiResponse<PageResponse<ProductResponse>> list(
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Boolean isActive,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable, HttpServletRequest http) {
        return ApiResponse.ok(productService.list(categoryId, search, isActive, pageable),
                "Operation successful", http.getRequestURI());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('product:read')")
    public ApiResponse<ProductResponse> get(@PathVariable UUID id, HttpServletRequest http) {
        return ApiResponse.ok(productService.get(id), "Operation successful", http.getRequestURI());
    }

    @PostMapping
    @PreAuthorize("hasAuthority('product:create')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ProductResponse> create(@Valid @RequestBody ProductRequest request,
                                               HttpServletRequest http) {
        return ApiResponse.created(productService.create(request),
                "Produk berhasil dibuat", http.getRequestURI());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('product:update')")
    public ApiResponse<ProductResponse> update(@PathVariable UUID id,
                                               @Valid @RequestBody ProductRequest request,
                                               HttpServletRequest http) {
        return ApiResponse.ok(productService.update(id, request),
                "Produk berhasil diubah", http.getRequestURI());
    }

    /**
     * Aktif/nonaktifkan. Terpisah dari PUT karena ini aksi satu klik dari daftar produk —
     * mengirim seluruh body produk untuk itu membuka peluang menimpa harga atau ambang
     * stok dengan nilai basi yang kebetulan ada di layar.
     */
    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAuthority('product:update')")
    public ApiResponse<ProductResponse> updateStatus(@PathVariable UUID id,
                                                     @Valid @RequestBody UpdateProductStatusRequest request,
                                                     HttpServletRequest http) {
        return ApiResponse.ok(productService.updateStatus(id, request.isActive()),
                request.isActive() ? "Produk diaktifkan" : "Produk dinonaktifkan",
                http.getRequestURI());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('product:delete')")
    public ApiResponse<Void> delete(@PathVariable UUID id, HttpServletRequest http) {
        productService.delete(id);
        return ApiResponse.ok(null, "Produk berhasil dihapus", http.getRequestURI());
    }
}
