package com.anekasnack.master.service.impl;

import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.master.entity.Category;
import com.anekasnack.master.entity.Product;
import com.anekasnack.master.model.ProductRequest;
import com.anekasnack.master.model.ProductResponse;
import com.anekasnack.master.repository.CategoryRepository;
import com.anekasnack.master.repository.ProductRepository;
import com.anekasnack.master.service.cache.MasterDataCache;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.common.exception.ResourceNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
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

@ExtendWith(MockitoExtension.class)
class ProductServiceTest {

    @Mock
    private ProductRepository productRepository;
    @Mock
    private CategoryRepository categoryRepository;
    @Mock
    private MasterDataCache cache;

    @InjectMocks
    private ProductServiceImpl productService;

    private Category keripik;
    private Product sanjai;

    @BeforeEach
    void setUp() {
        keripik = new Category();
        keripik.setId(UUID.randomUUID());
        keripik.setName("Keripik");
        keripik.setSkuPrefix("KRP");

        sanjai = new Product();
        sanjai.setId(UUID.randomUUID());
        sanjai.setSku("KSB-100G");
        sanjai.setName("Keripik Sanjai Balado 100g");
        sanjai.setCategory(keripik);
        sanjai.setBasePrice(12000L);
        sanjai.setLowStockThreshold(50);
    }

    private ProductRequest request(String sku) {
        return new ProductRequest(sku, "Keripik Sanjai Balado 100g", keripik.getId(),
                12000L, "pcs", 50, null);
    }

    @Test
    void createSuksesMemetakanCategoryNameDanBumpVersi() {
        when(categoryRepository.findById(keripik.getId())).thenReturn(Optional.of(keripik));
        when(productRepository.skuTaken("KSB-100G")).thenReturn(false);
        when(productRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        ProductResponse response = productService.create(request("KSB-100G"));

        assertThat(response.categoryName()).isEqualTo("Keripik");
        assertThat(response.basePrice()).isEqualTo(12000L);
        verify(cache).bumpVersion(MasterDataCache.RES_PRODUCTS);
    }

    @Test
    void createSkuDuplikatDitolak409() {
        when(categoryRepository.findById(keripik.getId())).thenReturn(Optional.of(keripik));
        when(productRepository.skuTaken("KSB-100G")).thenReturn(true);

        assertThatThrownBy(() -> productService.create(request("KSB-100G")))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.DUPLICATE_RESOURCE));
        verify(productRepository, never()).save(any());
    }

    /**
     * Inti perbaikan §4.4: cek duplikat WAJIB lewat {@code skuTaken} yang native, bukan
     * derived query yang ikut disaring {@code @SQLRestriction}. Kalau baris ini pernah
     * berubah, SKU produk ter-soft-delete kembali lolos ke constraint DB dan muncul
     * sebagai 500, bukan 409 yang bisa dijelaskan ke pengguna.
     */
    @Test
    void createSkuMilikProdukTerhapusTetapDitolak409() {
        when(categoryRepository.findById(keripik.getId())).thenReturn(Optional.of(keripik));
        // skuTaken menembus soft delete — produknya sudah tak ada, kodenya masih terpakai.
        when(productRepository.skuTaken("KKL-200G")).thenReturn(true);

        assertThatThrownBy(() -> productService.create(request("KKL-200G")))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.DUPLICATE_RESOURCE));
    }

    @Test
    void createKategoriTakDitemukan404() {
        when(categoryRepository.findById(keripik.getId())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> productService.create(request("KSB-100G")))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    /**
     * SKU kosong = "buatkan kodenya". Nomor diambil dari max yang sudah ada + 1, di bawah
     * advisory lock — bukan dari tabel counter yang bisa menyimpang begitu ada SKU manual
     * mengikuti pola yang sama.
     */
    @Test
    void createTanpaSkuMenomoriOtomatisDariAwalanKategori() {
        when(categoryRepository.findById(keripik.getId())).thenReturn(Optional.of(keripik));
        when(productRepository.highestSkuSeq("KRP")).thenReturn(18);
        when(productRepository.skuTaken("KRP-0019")).thenReturn(false);
        when(productRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        ProductResponse response = productService.create(request(null));

        assertThat(response.sku()).isEqualTo("KRP-0019");
        verify(productRepository).lockSkuSequence("KRP");
    }

    /** Produk pertama sebuah kategori mulai dari 0001, bukan 0000. */
    @Test
    void createTanpaSkuPadaKategoriKosongMulaiDari0001() {
        when(categoryRepository.findById(keripik.getId())).thenReturn(Optional.of(keripik));
        when(productRepository.highestSkuSeq("KRP")).thenReturn(0);
        when(productRepository.skuTaken("KRP-0001")).thenReturn(false);
        when(productRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        assertThat(productService.create(request(null)).sku()).isEqualTo("KRP-0001");
    }

    /**
     * SKU kosong pada UPDATE berarti PERTAHANKAN kode lama — bukan minta nomor baru.
     * Mengganti kode produk yang sudah tercetak di kemasan dan nota bukan efek samping
     * yang pantas dari sekadar menyimpan form.
     */
    @Test
    void updateTanpaSkuMempertahankanKodeLama() {
        when(productRepository.findByIdWithCategory(sanjai.getId())).thenReturn(Optional.of(sanjai));
        when(categoryRepository.findById(keripik.getId())).thenReturn(Optional.of(keripik));

        ProductResponse response = productService.update(sanjai.getId(), request(null));

        assertThat(response.sku()).isEqualTo("KSB-100G");
        verify(productRepository, never()).lockSkuSequence(any());
    }

    @Test
    void updateStatusHanyaMengubahStatus() {
        when(productRepository.findByIdWithCategory(sanjai.getId())).thenReturn(Optional.of(sanjai));

        ProductResponse response = productService.updateStatus(sanjai.getId(), false);

        assertThat(response.isActive()).isFalse();
        assertThat(response.basePrice()).isEqualTo(12000L);
        assertThat(response.name()).isEqualTo("Keripik Sanjai Balado 100g");
        verify(cache).evict(MasterDataCache.productKey(sanjai.getId()));
    }

    /** Detail mengirim description — daftar tidak, dan itulah alasan endpoint ini ada. */
    @Test
    void getMengirimDescription() {
        sanjai.setDescription("Varian kemasan besar");
        when(productRepository.findByIdWithCategory(sanjai.getId())).thenReturn(Optional.of(sanjai));

        assertThat(productService.get(sanjai.getId()).description()).isEqualTo("Varian kemasan besar");
    }

    @Test
    void updateBumpVersiDanEvictKunciEntity() {
        when(productRepository.findByIdWithCategory(sanjai.getId())).thenReturn(Optional.of(sanjai));
        when(categoryRepository.findById(keripik.getId())).thenReturn(Optional.of(keripik));

        productService.update(sanjai.getId(), request("KSB-100G"));

        verify(cache).bumpVersion(MasterDataCache.RES_PRODUCTS);
        verify(cache).evict(MasterDataCache.productKey(sanjai.getId()));
    }

    @Test
    void deleteSoftDeleteBumpDanEvict() {
        when(productRepository.findByIdWithCategory(sanjai.getId())).thenReturn(Optional.of(sanjai));

        productService.delete(sanjai.getId());

        verify(productRepository).delete(sanjai);
        // prices ikut di-bump: list harga menyaring produk terhapus.
        verify(cache).bumpVersion(MasterDataCache.RES_PRODUCTS, MasterDataCache.RES_PRICES);
        verify(cache).evict(MasterDataCache.productKey(sanjai.getId()));
    }

    /** Jalur client lintas modul membaca lewat cache per-entity. */
    @Test
    @SuppressWarnings("unchecked")
    void getProductMelewatiCachePerEntity() {
        when(cache.entity(anyString(), eq(ProductClientResponse.class), any()))
                .thenAnswer(inv -> ((Supplier<Optional<ProductClientResponse>>) inv.getArgument(2)).get());
        when(productRepository.findById(sanjai.getId())).thenReturn(Optional.of(sanjai));

        Optional<ProductClientResponse> result = productService.getProduct(sanjai.getId());

        assertThat(result).hasValueSatisfying(p -> {
            assertThat(p.sku()).isEqualTo("KSB-100G");
            assertThat(p.basePrice()).isEqualTo(12000L);
            assertThat(p.lowStockThreshold()).isEqualTo(50);
        });
    }

    /** Batch client (anti N+1 lintas modul) — satu findAllById, hasil ter-map by id. */
    @Test
    void getProductsBatchSatuQueryTerpetakanById() {
        when(productRepository.findAllById(any())).thenReturn(List.of(sanjai));

        Map<UUID, ProductClientResponse> result =
                productService.getProducts(List.of(sanjai.getId(), UUID.randomUUID()));

        assertThat(result).containsOnlyKeys(sanjai.getId());
        assertThat(result.get(sanjai.getId()).sku()).isEqualTo("KSB-100G");
    }

    /** Input kosong tidak menyentuh DB. */
    @Test
    void getProductsKosongTanpaQuery() {
        assertThat(productService.getProducts(List.of())).isEmpty();
        verify(productRepository, never()).findAllById(any());
    }
}
