package com.anekasnack.master.service;

import com.anekasnack.master.model.PriceCodeItemRequest;
import com.anekasnack.master.model.PriceCodeItemResponse;
import com.anekasnack.master.model.PriceCodeRequest;
import com.anekasnack.master.model.PriceCodeResponse;
import com.anekasnack.common.web.PageResponse;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.UUID;

/** Use case price code / daftar harga bernama (API_CONTRACT §4.6, FR-PRICE-01). */
public interface PriceCodeService {

    PageResponse<PriceCodeResponse> list(String search, Pageable pageable);

    /** Detail + seluruh isinya — sumber halaman {@code /owner/pricing/{id}}. */
    PriceCodeResponse get(UUID id);

    PriceCodeResponse create(PriceCodeRequest request);

    PriceCodeResponse update(UUID id, PriceCodeRequest request);

    /** Soft delete. DITOLAK bila masih dipakai outlet — pindahkan outletnya dulu. */
    void delete(UUID id);

    /**
     * GANTI SELURUH isi price code dengan daftar yang dikirim. Produk yang tidak ada
     * di payload dihapus itemnya, artinya kembali memakai {@code products.base_price}.
     */
    PriceCodeResponse replaceItems(UUID id, PriceCodeItemRequest request);

    /** Satu produk muncul di price code mana saja — kartu harga pada detail produk. */
    List<PriceCodeItemResponse> itemsByProduct(UUID productId);
}
