package com.anekasnack.master.service.impl;

import com.anekasnack.master.entity.Category;
import com.anekasnack.master.model.CategoryRequest;
import com.anekasnack.master.model.CategoryResponse;
import com.anekasnack.master.repository.CategoryRepository;
import com.anekasnack.master.repository.ProductRepository;
import com.anekasnack.master.service.CategoryService;
import com.anekasnack.master.service.cache.MasterDataCache;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;

import java.util.UUID;

import static com.anekasnack.master.service.cache.MasterDataCache.RES_CATEGORIES;
import static com.anekasnack.master.service.cache.MasterDataCache.RES_PRODUCTS;

/** Kategori produk (API_CONTRACT §4.3). Nama unik antar baris aktif. */
@Slf4j
@Service
@RequiredArgsConstructor
public class CategoryServiceImpl implements CategoryService {

    private static final TypeReference<PageResponse<CategoryResponse>> PAGE_TYPE =
            new TypeReference<>() {
            };

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final MasterDataCache cache;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CategoryResponse> list(String search, Pageable pageable) {
        String params = search + ";" + PageResponses.params(pageable);
        return cache.list(RES_CATEGORIES, params, PAGE_TYPE,
                () -> PageResponses.from(categoryRepository
                        .search(likePattern(search), pageable)
                        .map(this::toResponse)));
    }

    @Override
    @Transactional(readOnly = true)
    public CategoryResponse get(UUID id) {
        return toResponse(find(id));
    }

    @Override
    @Transactional
    public CategoryResponse create(CategoryRequest request) {
        ensureNameAvailable(request.name(), null);
        Category category = new Category();
        apply(category, request);
        // saveAndFlush: @CreationTimestamp baru terisi saat flush — tanpa ini
        // createdAt di response create selalu null.
        CategoryResponse response = toResponse(categoryRepository.saveAndFlush(category));
        cache.bumpVersion(RES_CATEGORIES);
        log.info("Kategori {} dibuat", response.name());
        return response;
    }

    @Override
    @Transactional
    public CategoryResponse update(UUID id, CategoryRequest request) {
        Category category = find(id);
        ensureNameAvailable(request.name(), id);
        apply(category, request);
        // categoryName menumpang di list products → versinya ikut naik.
        cache.bumpVersion(RES_CATEGORIES, RES_PRODUCTS);
        return toResponse(category);
    }

    @Override
    @Transactional
    public void delete(UUID id) {
        Category category = find(id);
        if (productRepository.existsByCategoryId(id)) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Kategori masih dipakai produk aktif, pindahkan produknya dulu");
        }
        categoryRepository.delete(category);
        cache.bumpVersion(RES_CATEGORIES, RES_PRODUCTS);
        log.info("Kategori {} dihapus (soft)", category.getName());
    }

    private Category find(UUID id) {
        return categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Kategori " + id + " tidak ditemukan"));
    }

    private void ensureNameAvailable(String name, UUID selfId) {
        categoryRepository.findByNameIgnoreCase(name)
                .filter(existing -> !existing.getId().equals(selfId))
                .ifPresent(existing -> {
                    throw new BusinessException(ErrorCode.DUPLICATE_RESOURCE,
                            "Kategori dengan nama '" + name + "' sudah ada");
                });
    }

    private void apply(Category category, CategoryRequest request) {
        category.setName(request.name());
        category.setSkuPrefix(resolveSkuPrefix(request.skuPrefix(), request.name(), category));
        category.setDescription(request.description());
    }

    /**
     * Awalan SKU dari permintaan, atau diturunkan dari nama kategori bila kosong.
     *
     * <p>Diturunkan otomatis supaya owner tidak dipaksa memikirkan kode saat ia hanya
     * ingin menambah kategori — sekaligus supaya klien lama yang hanya mengirim
     * name+description tidak patah. Bentrok diselesaikan dengan menambah angka
     * ("KER" → "KER2"), bukan dengan menolak: yang penting unik dan stabil, bukan indah.</p>
     */
    private String resolveSkuPrefix(String requested, String name, Category category) {
        if (requested != null && !requested.isBlank()) {
            String prefix = requested.trim().toUpperCase();
            ensurePrefixAvailable(prefix, category.getId());
            return prefix;
        }
        // Kategori yang sudah punya awalan tidak diganti diam-diam saat namanya diubah:
        // mengubah awalan berarti produk lama dan baru punya pola kode yang berbeda.
        if (category.getSkuPrefix() != null && !category.getSkuPrefix().isBlank()) {
            return category.getSkuPrefix();
        }

        String base = name.replaceAll("[^A-Za-z0-9]", "").toUpperCase();
        base = base.isEmpty() ? "PRD" : base.substring(0, Math.min(3, base.length()));
        if (categoryRepository.findBySkuPrefixIgnoreCase(base).isEmpty()) {
            return base;
        }
        for (int suffix = 2; suffix <= 99; suffix++) {
            String candidate = base + suffix;
            if (categoryRepository.findBySkuPrefixIgnoreCase(candidate).isEmpty()) {
                return candidate;
            }
        }
        throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                "Tidak bisa membuat awalan SKU otomatis untuk kategori ini, isi manual");
    }

    private void ensurePrefixAvailable(String prefix, UUID selfId) {
        categoryRepository.findBySkuPrefixIgnoreCase(prefix)
                .filter(existing -> !existing.getId().equals(selfId))
                .ifPresent(existing -> {
                    throw new BusinessException(ErrorCode.DUPLICATE_RESOURCE,
                            "Awalan SKU '" + prefix + "' sudah dipakai kategori "
                                    + existing.getName());
                });
    }

    /** Pattern lowercase siap pakai — parameter null di lower() bikin PG gagal infer tipe. */
    private String likePattern(String search) {
        return search == null || search.isBlank()
                ? null : "%" + search.trim().toLowerCase() + "%";
    }

    private CategoryResponse toResponse(Category category) {
        return new CategoryResponse(category.getId(), category.getName(),
                category.getSkuPrefix(), category.getDescription(), category.getCreatedAt());
    }
}
