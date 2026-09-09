package com.anekasnack.master.service.impl;

import com.anekasnack.master.client.PriceCodeClientResponse;
import com.anekasnack.master.client.PriceCodeItemClientResponse;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.master.entity.Outlet;
import com.anekasnack.master.entity.PriceCode;
import com.anekasnack.master.entity.PriceCodeItem;
import com.anekasnack.master.repository.OutletRepository;
import com.anekasnack.master.repository.PriceCodeItemRepository;
import com.anekasnack.master.repository.PriceCodeRepository;
import com.anekasnack.master.service.PriceService;
import com.anekasnack.master.service.cache.MasterDataCache;
import com.anekasnack.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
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
@Slf4j
@Service
@RequiredArgsConstructor
public class PriceServiceImpl implements PriceService {

    /**
     * Kode price code yang menghargai penjualan di depan van (26 Agu 2026).
     *
     * <p>Penandanya sengaja KODE, bukan kolom {@code is_walk_in} — keputusan pemilik proyek.
     * Konsekuensinya diterima sadar dan dijawab {@link #walkInPriceCode()}: owner bisa
     * menghapus, menonaktifkan, atau mengganti kodenya dari layar price code, dan penjualan
     * van lalu jatuh ke harga dasar.</p>
     */
    private static final String WALK_IN_CODE = "Walk-In";

    private final OutletRepository outletRepository;
    private final PriceCodeRepository priceCodeRepository;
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
        return priceIn(priceCode == null ? null : priceCode.getId(), productId);
    }

    /**
     * Harga walk-in — price code {@value #WALK_IN_CODE}, dengan {@code base_price} sebagai
     * jaring terakhirnya.
     *
     * <p>Ketiadaan price code itu <b>bukan galat</b>: menolak penjualan karena owner
     * menghapus sebuah daftar harga berarti satu ketukan di layar master menghentikan
     * seluruh penjualan di van, sementara harga dasar adalah angka yang sah dan sudah ada
     * di tangan sales. Dicatat WARN justru karena tidak ada layar yang bisa
     * memperlihatkannya — harganya tetap tampil wajar, hanya lebih rendah daripada yang
     * dimaksudkan owner.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public long getWalkInPrice(UUID productId) {
        UUID priceCodeId = walkInPriceCode().orElse(null);
        if (priceCodeId == null) {
            log.warn("Price code '{}' tidak ada/nonaktif; produk {} dihargai base_price "
                    + "untuk penjualan walk-in", WALK_IN_CODE, productId);
        }
        return priceIn(priceCodeId, productId);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<UUID> walkInPriceCodeId() {
        return walkInPriceCode();
    }

    /**
     * Price code walk-in yang benar-benar BERLAKU; kosong bila tak ada.
     *
     * <p>{@code @SQLRestriction} pada entity sudah menyaring yang ter-soft-delete, jadi yang
     * perlu diperiksa di sini tinggal {@code isActive} — dua cara berbeda untuk mematikan
     * satu daftar harga, dan yang kedua tidak meninggalkan jejak di {@code deleted_at}.</p>
     */
    private Optional<UUID> walkInPriceCode() {
        return priceCodeRepository.findByCodeIgnoreCase(WALK_IN_CODE)
                .filter(PriceCode::isActive)
                .map(PriceCode::getId);
    }

    /**
     * Aturan §4.6 dalam satu tempat: harga price code bila terdaftar, {@code base_price}
     * bila tidak — dan {@code base_price} juga bila price code-nya memang tak ada.
     *
     * <p>Ditulis SEKALI dan dipakai jalur outlet maupun jalur walk-in. Dua salinan akan
     * menyimpang tepat pada cabang yang paling mudah terlupa (aturan 2: produk yang tak
     * terdaftar di price code-nya), dan gejalanya hanyalah angka keliru yang masuk akal.</p>
     */
    private long priceIn(UUID priceCodeId, UUID productId) {
        if (priceCodeId != null) {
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

    /**
     * Isi sekumpulan price code (§15.1) — SATU query, tanpa cache.
     *
     * <p>Sengaja TIDAK menumpang cache per-(price code, produk) yang dipakai
     * {@link #getEffectivePrice}: kunci itu dirancang untuk pertanyaan satuan, dan
     * membacanya sebanyak isi price code berarti puluhan round-trip Redis menggantikan
     * satu query database. Jalur ini pun bukan jalur panas — ia dipanggil sekali per
     * sinkronisasi perangkat, bukan sekali per baris dokumen.</p>
     *
     * <p>Koleksi kosong dijawab lebih awal: {@code in ()} bukan SQL yang sah, dan outlet
     * yang seluruhnya memakai harga dasar adalah keadaan yang WAJAR (§4.6 aturan 3),
     * bukan kekeliruan pemanggil.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public List<PriceCodeItemClientResponse> itemsByPriceCodes(Collection<UUID> priceCodeIds) {
        if (priceCodeIds == null || priceCodeIds.isEmpty()) {
            return List.of();
        }
        return itemRepository.findClientItemsByPriceCodeIds(priceCodeIds);
    }

    /**
     * Label golongan harga untuk dropdown form outlet baru (UC-S-05) — bukan isinya.
     *
     * <p>Terurut {@code code} supaya dua perangkat memajang daftar yang sama. Segelintir
     * baris dari tabel yang jarang berubah, jadi sengaja tanpa cache — alasan yang sama
     * dengan {@code ProvinceServiceImpl.listActiveProvinces}.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public List<PriceCodeClientResponse> listActivePriceCodes() {
        return priceCodeRepository.findAllActive().stream()
                .map(pc -> new PriceCodeClientResponse(pc.getId(), pc.getCode(), pc.getName()))
                .toList();
    }
}
