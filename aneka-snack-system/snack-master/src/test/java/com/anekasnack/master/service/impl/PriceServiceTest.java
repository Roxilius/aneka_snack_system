package com.anekasnack.master.service.impl;

import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.master.entity.Outlet;
import com.anekasnack.master.entity.PriceCode;
import com.anekasnack.master.entity.PriceCodeItem;
import com.anekasnack.master.entity.Product;
import com.anekasnack.master.repository.OutletRepository;
import com.anekasnack.master.repository.PriceCodeItemRepository;
import com.anekasnack.master.service.cache.MasterDataCache;
import com.anekasnack.common.exception.ResourceNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Resolusi harga efektif (FR-PRICE-01). KETIGA jalurnya diuji — kelengkapan itulah
 * inti aturannya: isi price code memang boleh sebagian, dan outlet boleh tanpa code
 * sama sekali. Kalau satu jalur diam-diam berubah, gejalanya adalah harga salah yang
 * baru ketahuan setelah barang terjual.
 */
@ExtendWith(MockitoExtension.class)
class PriceServiceTest {

    @Mock
    private OutletRepository outletRepository;
    @Mock
    private PriceCodeItemRepository itemRepository;
    @Mock
    private ProductClient productClient;
    @Mock
    private MasterDataCache cache;

    @InjectMocks
    private PriceServiceImpl priceService;

    private Outlet outlet;
    private Product product;
    private PriceCode grosir;

    @BeforeEach
    void setUp() {
        product = new Product();
        product.setId(UUID.randomUUID());
        product.setBasePrice(12000L);

        grosir = new PriceCode();
        grosir.setId(UUID.randomUUID());
        grosir.setCode("A");
        grosir.setName("Harga Grosir");

        outlet = new Outlet();
        outlet.setId(UUID.randomUUID());
    }

    @SuppressWarnings("unchecked")
    private void cachePassthrough() {
        when(cache.entity(anyString(), eq(Long.class), any()))
                .thenAnswer(inv -> ((Supplier<Optional<Long>>) inv.getArgument(2)).get());
    }

    private PriceCodeItem item(long price) {
        PriceCodeItem row = new PriceCodeItem();
        row.setPriceCode(grosir);
        row.setProduct(product);
        row.setPrice(price);
        return row;
    }

    /** Jalur 1: produk terdaftar di price code outlet → harga code yang dipakai. */
    @Test
    void produkTerdaftarDiPriceCodeMemakaiHargaCode() {
        outlet.setPriceCode(grosir);
        when(outletRepository.findById(outlet.getId())).thenReturn(Optional.of(outlet));
        cachePassthrough();
        when(itemRepository.findByPriceCodeIdAndProductId(grosir.getId(), product.getId()))
                .thenReturn(Optional.of(item(9000L)));

        assertThat(priceService.getEffectivePrice(outlet.getId(), product.getId()))
                .isEqualTo(9000L);
        verify(productClient, never()).getProduct(any());
    }

    /**
     * Jalur 2: price code memang boleh memuat SEBAGIAN produk. Yang tidak terdaftar
     * jatuh ke base price — tanpa aturan ini setiap produk baru jadi lubang senyap
     * di semua price code sekaligus.
     */
    @Test
    void produkTakTerdaftarDiPriceCodeJatuhKeBasePrice() {
        outlet.setPriceCode(grosir);
        when(outletRepository.findById(outlet.getId())).thenReturn(Optional.of(outlet));
        cachePassthrough();
        when(itemRepository.findByPriceCodeIdAndProductId(grosir.getId(), product.getId()))
                .thenReturn(Optional.empty());
        when(productClient.getProduct(product.getId())).thenReturn(Optional.of(
                new ProductClientResponse(product.getId(), "KKL-100G", "Karak Kaliang",
                        product.getBasePrice(), 30)));

        assertThat(priceService.getEffectivePrice(outlet.getId(), product.getId()))
                .isEqualTo(12000L);
    }

    /** Jalur 3: outlet tanpa price code — seluruh produk memakai harga dasar. */
    @Test
    void outletTanpaPriceCodeMemakaiBasePriceTanpaMenyentuhTabelHarga() {
        when(outletRepository.findById(outlet.getId())).thenReturn(Optional.of(outlet));
        when(productClient.getProduct(product.getId())).thenReturn(Optional.of(
                new ProductClientResponse(product.getId(), "KKL-100G", "Karak Kaliang",
                        product.getBasePrice(), 30)));

        assertThat(priceService.getEffectivePrice(outlet.getId(), product.getId()))
                .isEqualTo(12000L);
        verify(itemRepository, never()).findByPriceCodeIdAndProductId(any(), any());
        verify(cache, never()).entity(anyString(), eq(Long.class), any());
    }

    @Test
    void outletTakDikenal404() {
        UUID unknown = UUID.randomUUID();
        when(outletRepository.findById(unknown)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> priceService.getEffectivePrice(unknown, product.getId()))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("Outlet");
    }

    @Test
    void produkTakDikenal404() {
        when(outletRepository.findById(outlet.getId())).thenReturn(Optional.of(outlet));
        when(productClient.getProduct(product.getId())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> priceService.getEffectivePrice(outlet.getId(), product.getId()))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("Produk");
    }
}
