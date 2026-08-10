package com.anekasnack.master.controller;

import com.anekasnack.master.model.PriceCodeItemRequest;
import com.anekasnack.master.model.PriceCodeItemResponse;
import com.anekasnack.master.model.PriceCodeRequest;
import com.anekasnack.master.model.PriceCodeResponse;
import com.anekasnack.master.service.PriceCodeService;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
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

import java.util.List;
import java.util.UUID;

/**
 * Endpoint price code / daftar harga bernama (API_CONTRACT §4.6).
 *
 * <p>Memakai keluarga permission {@code price_code:*} SENDIRI, bukan menumpang
 * {@code product:*} seperti {@link CategoryController}. Alasannya konkret: V002 memberi
 * WAREHOUSE_STAFF {@code product:create/read/update}, jadi price code yang ikut keluarga
 * produk berarti staf gudang bisa menaikkan harga jual. Penetapan harga adalah wewenang
 * Owner (PRD §10.5 FR-PRICE-01), dan V002 mengecualikan {@code price_code} dari aturan
 * grant warehouse maupun sales.</p>
 *
 * <p>GET pun dijaga izin — berbeda dari kategori/provinsi yang terbuka untuk semua
 * pemegang token: harga beli-jual adalah informasi komersial, bukan data referensi.</p>
 *
 * <p>Tanpa try-catch: exception dipetakan terpusat oleh GlobalExceptionHandler.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/price-codes")
@RequiredArgsConstructor
public class PriceCodeController {

    private final PriceCodeService priceCodeService;

    @GetMapping
    @PreAuthorize("hasAuthority('price_code:read')")
    public ApiResponse<PageResponse<PriceCodeResponse>> list(
            @RequestParam(required = false) String search,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(priceCodeService.list(search, pageable),
                "Operation successful", http.getRequestURI());
    }

    /**
     * Harga sebuah produk di seluruh price code — sumber kartu harga pada detail produk.
     *
     * <p>Dipetakan SEBELUM {@code /{id}} supaya "items" tidak lebih dulu tertangkap
     * sebagai UUID (pola yang sama dengan {@code /pending-approval} di OutletController).</p>
     */
    @GetMapping("/items")
    @PreAuthorize("hasAuthority('price_code:read')")
    public ApiResponse<List<PriceCodeItemResponse>> itemsByProduct(
            @RequestParam UUID productId, HttpServletRequest http) {
        return ApiResponse.ok(priceCodeService.itemsByProduct(productId),
                "Operation successful", http.getRequestURI());
    }

    /** Detail + seluruh isinya — halaman {@code /owner/pricing/{id}}. */
    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('price_code:read')")
    public ApiResponse<PriceCodeResponse> get(@PathVariable UUID id, HttpServletRequest http) {
        return ApiResponse.ok(priceCodeService.get(id), "Operation successful",
                http.getRequestURI());
    }

    @PostMapping
    @PreAuthorize("hasAuthority('price_code:create')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<PriceCodeResponse> create(@Valid @RequestBody PriceCodeRequest request,
                                                 HttpServletRequest http) {
        return ApiResponse.created(priceCodeService.create(request),
                "Price code berhasil dibuat", http.getRequestURI());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('price_code:update')")
    public ApiResponse<PriceCodeResponse> update(@PathVariable UUID id,
                                                 @Valid @RequestBody PriceCodeRequest request,
                                                 HttpServletRequest http) {
        return ApiResponse.ok(priceCodeService.update(id, request),
                "Price code berhasil diubah", http.getRequestURI());
    }

    /**
     * GANTI SELURUH isi. Produk yang tidak ada di payload dihapus itemnya — artinya
     * kembali memakai harga dasar. Sengaja bukan upsert per baris: layar menyunting
     * beberapa harga sekaligus lalu menyimpan sekali, dan "hapus harga khusus" jadi
     * sekadar mengosongkan isian tanpa perlu endpoint delete tersendiri.
     */
    @PutMapping("/{id}/items")
    @PreAuthorize("hasAuthority('price_code:update')")
    public ApiResponse<PriceCodeResponse> replaceItems(
            @PathVariable UUID id,
            @Valid @RequestBody PriceCodeItemRequest request,
            HttpServletRequest http) {
        return ApiResponse.ok(priceCodeService.replaceItems(id, request),
                "Harga price code berhasil disimpan", http.getRequestURI());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('price_code:delete')")
    public ApiResponse<Void> delete(@PathVariable UUID id, HttpServletRequest http) {
        priceCodeService.delete(id);
        return ApiResponse.ok(null, "Price code berhasil dihapus", http.getRequestURI());
    }
}
