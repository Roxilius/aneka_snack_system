package com.anekasnack.master.service.impl;

import com.anekasnack.master.entity.Category;
import com.anekasnack.master.model.CategoryRequest;
import com.anekasnack.master.model.CategoryResponse;
import com.anekasnack.master.repository.CategoryRepository;
import com.anekasnack.master.repository.ProductRepository;
import com.anekasnack.master.service.cache.MasterDataCache;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CategoryServiceTest {

    @Mock
    private CategoryRepository categoryRepository;
    @Mock
    private ProductRepository productRepository;
    @Mock
    private MasterDataCache cache;

    @InjectMocks
    private CategoryServiceImpl categoryService;

    private Category keripik;

    @BeforeEach
    void setUp() {
        keripik = new Category();
        keripik.setId(UUID.randomUUID());
        keripik.setName("Keripik");
    }

    @Test
    void createSuksesLaluBumpVersiCategories() {
        when(categoryRepository.findByNameIgnoreCase("Rendang")).thenReturn(Optional.empty());
        when(categoryRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));

        CategoryResponse response = categoryService.create(new CategoryRequest("Rendang", null, null));

        assertThat(response.name()).isEqualTo("Rendang");
        verify(cache).bumpVersion(MasterDataCache.RES_CATEGORIES);
    }

    @Test
    void createNamaDuplikatDitolak409() {
        when(categoryRepository.findByNameIgnoreCase("Keripik")).thenReturn(Optional.of(keripik));

        assertThatThrownBy(() -> categoryService.create(new CategoryRequest("Keripik", null, null)))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.DUPLICATE_RESOURCE));
        verify(categoryRepository, never()).saveAndFlush(any());
    }

    /** Update memakai nama miliknya sendiri bukan duplikat. */
    @Test
    void updateDenganNamaSendiriBoleh() {
        when(categoryRepository.findById(keripik.getId())).thenReturn(Optional.of(keripik));
        when(categoryRepository.findByNameIgnoreCase("Keripik")).thenReturn(Optional.of(keripik));

        CategoryResponse response = categoryService.update(keripik.getId(),
                new CategoryRequest("Keripik", null, "deskripsi baru"));

        assertThat(response.description()).isEqualTo("deskripsi baru");
        // categoryName menumpang di list products → dua versi naik.
        verify(cache).bumpVersion(MasterDataCache.RES_CATEGORIES, MasterDataCache.RES_PRODUCTS);
    }

    @Test
    void deleteKategoriYangMasihDipakaiProdukDitolak() {
        when(categoryRepository.findById(keripik.getId())).thenReturn(Optional.of(keripik));
        when(productRepository.existsByCategoryId(keripik.getId())).thenReturn(true);

        assertThatThrownBy(() -> categoryService.delete(keripik.getId()))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED));
        verify(categoryRepository, never()).delete(any(Category.class));
    }

    @Test
    void deleteSuksesSoftDeleteViaRepository() {
        when(categoryRepository.findById(keripik.getId())).thenReturn(Optional.of(keripik));
        when(productRepository.existsByCategoryId(keripik.getId())).thenReturn(false);

        categoryService.delete(keripik.getId());

        verify(categoryRepository).delete(keripik);
        verify(cache).bumpVersion(MasterDataCache.RES_CATEGORIES, MasterDataCache.RES_PRODUCTS);
    }
}
