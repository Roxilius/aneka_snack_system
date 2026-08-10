package com.anekasnack.master.service.impl;

import com.anekasnack.master.entity.PriceCode;
import com.anekasnack.master.entity.PriceCodeItem;
import com.anekasnack.master.entity.Product;
import com.anekasnack.master.model.PriceCodeItemRequest;
import com.anekasnack.master.model.PriceCodeRequest;
import com.anekasnack.master.model.PriceCodeResponse;
import com.anekasnack.master.repository.IdCount;
import com.anekasnack.master.repository.OutletRepository;
import com.anekasnack.master.repository.PriceCodeItemRepository;
import com.anekasnack.master.repository.PriceCodeRepository;
import com.anekasnack.master.repository.ProductRepository;
import com.anekasnack.master.service.cache.MasterDataCache;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.platform.client.ErrorCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PriceCodeServiceTest {

    @Mock
    private PriceCodeRepository priceCodeRepository;
    @Mock
    private PriceCodeItemRepository itemRepository;
    @Mock
    private ProductRepository productRepository;
    @Mock
    private OutletRepository outletRepository;
    @Mock
    private MasterDataCache cache;

    @InjectMocks
    private PriceCodeServiceImpl service;

    private PriceCode grosir;
    private Product karak;
    private Product sanjai;

    @BeforeEach
    void setUp() {
        grosir = new PriceCode();
        grosir.setId(UUID.randomUUID());
        grosir.setCode("A");
        grosir.setName("Harga Grosir");

        karak = new Product();
        karak.setId(UUID.randomUUID());
        karak.setSku("KKL-100G");
        karak.setName("Karak Kaliang 100g");

        sanjai = new Product();
        sanjai.setId(UUID.randomUUID());
        sanjai.setSku("KSB-100G");
        sanjai.setName("Keripik Sanjai Balado 100g");
    }

    private PriceCodeItem item(Product product, long price) {
        PriceCodeItem row = new PriceCodeItem();
        row.setPriceCode(grosir);
        row.setProduct(product);
        row.setPrice(price);
        return row;
    }

    /**
     * `get()` menghitung item dari daftar yang memang sudah dimuat, jadi hanya
     * `outletCount` yang butuh query agregat — outlet tidak pernah ikut dimuat di sini.
     */
    private void stubOutletCount(long outlets) {
        when(outletRepository.countByPriceCodeIds(anyList()))
                .thenReturn(List.of(new IdCount(grosir.getId(), outlets)));
    }

    @Test
    void createKodeDuplikatDitolak409() {
        when(priceCodeRepository.findByCodeIgnoreCase("A")).thenReturn(Optional.of(grosir));

        assertThatThrownBy(() -> service.create(new PriceCodeRequest("A", "Grosir Lain", null)))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.DUPLICATE_RESOURCE));
    }

    /** Kode disimpan huruf besar supaya "a" dan "A" tidak jadi dua daftar harga. */
    @Test
    void createMenormalkanKodeKeHurufBesar() {
        when(priceCodeRepository.findByCodeIgnoreCase("a")).thenReturn(Optional.empty());
        when(priceCodeRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));

        PriceCodeResponse response = service.create(new PriceCodeRequest("a", " Harga Grosir ", null));

        assertThat(response.code()).isEqualTo("A");
        assertThat(response.name()).isEqualTo("Harga Grosir");
        verify(cache).bumpVersion(MasterDataCache.RES_PRICES);
    }

    /**
     * Guard hapus (§4.6). Menghapusnya diam-diam akan menurunkan seluruh harga di
     * outlet yang memakainya ke harga dasar tanpa peringatan apa pun.
     */
    @Test
    void deleteYangMasihDipakaiOutletDitolakDanTidakMenyentuhBaris() {
        when(priceCodeRepository.findById(grosir.getId())).thenReturn(Optional.of(grosir));
        when(outletRepository.existsByPriceCodeId(grosir.getId())).thenReturn(true);

        assertThatThrownBy(() -> service.delete(grosir.getId()))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED));

        verify(priceCodeRepository, never()).delete(any(PriceCode.class));
        verify(itemRepository, never()).deleteByPriceCodeId(any());
    }

    /** Induk di-SOFT delete, jadi ON DELETE CASCADE tidak menolong — isinya dibuang eksplisit. */
    @Test
    void deleteYangTidakDipakaiMembuangIsinyaJuga() {
        when(priceCodeRepository.findById(grosir.getId())).thenReturn(Optional.of(grosir));
        when(outletRepository.existsByPriceCodeId(grosir.getId())).thenReturn(false);
        when(itemRepository.findByPriceCodeId(grosir.getId()))
                .thenReturn(List.of(item(karak, 9000L)));

        service.delete(grosir.getId());

        verify(itemRepository).deleteByPriceCodeId(grosir.getId());
        verify(priceCodeRepository).delete(grosir);
        verify(cache).evict(MasterDataCache.priceCodeItemKey(grosir.getId(), karak.getId()));
    }

    /**
     * Inti PUT /items: produk yang TIDAK dikirim dihapus itemnya — itulah satu-satunya
     * cara membatalkan harga khusus, dan layar menyebutnya "kosongkan = pakai harga dasar".
     */
    @Test
    void replaceItemsMenghapusYangTidakDikirimDanMengevictKeduanya() {
        when(priceCodeRepository.findById(grosir.getId())).thenReturn(Optional.of(grosir));
        // Panggilan pertama = isi LAMA (sebelum dibuang), kedua = isi baru yang dibaca `get()`.
        when(itemRepository.findByPriceCodeId(grosir.getId()))
                .thenReturn(List.of(item(karak, 9000L)))
                .thenReturn(List.of(item(sanjai, 11000L)));
        when(productRepository.findById(sanjai.getId())).thenReturn(Optional.of(sanjai));
        when(itemRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        stubOutletCount(2);

        service.replaceItems(grosir.getId(), new PriceCodeItemRequest(List.of(
                new PriceCodeItemRequest.Item(sanjai.getId(), 11000L))));

        verify(itemRepository).deleteByPriceCodeId(grosir.getId());
        // Karak DIHAPUS: harganya berubah (kembali ke base price), jadi kuncinya ikut dibuang.
        verify(cache).evict(MasterDataCache.priceCodeItemKey(grosir.getId(), karak.getId()));
        verify(cache).evict(MasterDataCache.priceCodeItemKey(grosir.getId(), sanjai.getId()));
        verify(cache).bumpVersion(MasterDataCache.RES_PRICES);
    }

    @Test
    void replaceItemsProdukGandaDitolak() {
        when(priceCodeRepository.findById(grosir.getId())).thenReturn(Optional.of(grosir));
        when(itemRepository.findByPriceCodeId(grosir.getId())).thenReturn(List.of());
        when(productRepository.findById(karak.getId())).thenReturn(Optional.of(karak));
        when(itemRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        assertThatThrownBy(() -> service.replaceItems(grosir.getId(),
                new PriceCodeItemRequest(List.of(
                        new PriceCodeItemRequest.Item(karak.getId(), 9000L),
                        new PriceCodeItemRequest.Item(karak.getId(), 9500L)))))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED));
    }

    @Test
    void replaceItemsProdukTakDikenal404() {
        UUID hilang = UUID.randomUUID();
        when(priceCodeRepository.findById(grosir.getId())).thenReturn(Optional.of(grosir));
        when(itemRepository.findByPriceCodeId(grosir.getId())).thenReturn(List.of());
        when(productRepository.findById(hilang)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.replaceItems(grosir.getId(),
                new PriceCodeItemRequest(List.of(
                        new PriceCodeItemRequest.Item(hilang, 9000L)))))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    /** Agregat datang dari DB, bukan dari `items.size()` yang hanya sehalaman. */
    @Test
    void getMembawaItemCountDanOutletCount() {
        when(priceCodeRepository.findById(grosir.getId())).thenReturn(Optional.of(grosir));
        when(itemRepository.findByPriceCodeId(grosir.getId()))
                .thenReturn(List.of(item(karak, 9000L)));
        stubOutletCount(4);

        PriceCodeResponse response = service.get(grosir.getId());

        assertThat(response.itemCount()).isEqualTo(1);
        assertThat(response.outletCount()).isEqualTo(4);
        assertThat(response.items()).singleElement()
                .satisfies(it -> assertThat(it.productSku()).isEqualTo("KKL-100G"));
    }

    @Test
    void getTakDitemukan404() {
        UUID hilang = UUID.randomUUID();
        when(priceCodeRepository.findById(hilang)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.get(hilang))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
