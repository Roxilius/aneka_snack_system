package com.anekasnack.master.service.impl;

import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.master.entity.Outlet;
import com.anekasnack.master.entity.PriceCode;
import com.anekasnack.master.entity.PriceCodeItem;
import com.anekasnack.master.repository.OutletRepository;
import com.anekasnack.master.repository.PriceCodeItemRepository;
import com.anekasnack.master.service.PriceService;
import com.anekasnack.master.service.cache.MasterDataCache;
import com.anekasnack.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/**
 * Harga efektif satu produk di satu outlet (API_CONTRACT §4.6, FR-PRICE-01).
 *
 * <p>Tiga jalur, dan ketiganya wajib ber-test:</p>
 * <ol>
 *   <li>outlet punya price code DAN produknya terdaftar di sana → harga price code;</li>
 *   <li>outlet punya price code tapi produknya TIDAK terdaftar → {@code base_price}
 *       (isi price code memang boleh sebagian);</li>
 *   <li>outlet TANPA price code → {@code base_price} untuk seluruh produk.</li>
 * </ol>
 *
 * <p>Pasangan outlet→price code dibaca langsung dari DB (satu lookup primary key,
 * tidak di-cache) supaya mengganti price code sebuah outlet langsung mengubah harga
 * efektifnya. Yang di-cache adalah harga per (price code, produk) — kunci yang bisa
 * di-evict dengan presisi saat isi price code diganti.</p>
 */
@Service
@RequiredArgsConstructor
public class PriceServiceImpl implements PriceService {

    private final OutletRepository outletRepository;
    private final PriceCodeItemRepository itemRepository;
    private final ProductClient productClient;
    private final MasterDataCache cache;

    @Override
    @Transactional(readOnly = true)
    public long getEffectivePrice(UUID outletId, UUID productId) {
        Outlet outlet = outletRepository.findById(outletId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Outlet " + outletId + " tidak ditemukan"));
        PriceCode priceCode = outlet.getPriceCode();

        if (priceCode != null) {
            UUID priceCodeId = priceCode.getId();
            var special = cache.entity(
                    MasterDataCache.priceCodeItemKey(priceCodeId, productId), Long.class,
                    () -> itemRepository.findByPriceCodeIdAndProductId(priceCodeId, productId)
                            .map(PriceCodeItem::getPrice));
            if (special.isPresent()) {
                return special.get();
            }
        }

        return productClient.getProduct(productId)
                .map(ProductClientResponse::basePrice)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Produk " + productId + " tidak ditemukan"));
    }
}
