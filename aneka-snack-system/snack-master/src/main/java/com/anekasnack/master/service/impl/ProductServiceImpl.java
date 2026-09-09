package com.anekasnack.master.service.impl;

import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.master.entity.Category;
import com.anekasnack.master.entity.Product;
import com.anekasnack.master.model.ProductRequest;
import com.anekasnack.master.model.ProductResponse;
import com.anekasnack.master.repository.CategoryRepository;
import com.anekasnack.master.repository.ProductRepository;
import com.anekasnack.master.service.ProductService;
import com.anekasnack.master.service.cache.MasterDataCache;
import com.anekasnack.common.event.AuditLogPublisher;
import com.anekasnack.common.event.AuditSnapshot;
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

import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

import static com.anekasnack.master.service.cache.MasterDataCache.RES_PRICES;
import static com.anekasnack.master.service.cache.MasterDataCache.RES_PRODUCTS;

/** Produk (API_CONTRACT §4.4). SKU unik global; harga Rupiah utuh. */
@Slf4j
@Service
@RequiredArgsConstructor
public class ProductServiceImpl implements ProductService {

    private static final TypeReference<PageResponse<ProductResponse>> PAGE_TYPE =
            new TypeReference<>() {
            };

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final MasterDataCache cache;
    private final AuditLogPublisher auditLogPublisher;

    /**
     * Jejak audit produk sengaja HANYA soal harga dasar (FR-AUDIT-01, yang menyebut
     * {@code products.base_price} — bukan {@code products}).
     *
     * <p>Mengganti nama, kategori, atau satuan tidak melahirkan baris: skenario alternatif
     * UC-O-24 menolak mencatat segalanya karena log yang penuh perubahan yang tak seorang
     * pun cari berhenti bisa dibaca. Harga dasarlah yang menentukan uang — ia dipakai
     * setiap produk yang tidak berharga khusus, dan sebagai harga FOC.
     *
     * <p><b>Nilai yang sama tidak ditulis</b> (no-op guard, pola {@code SystemSettingServiceImpl}):
     * tanpa itu setiap penyimpanan form produk menumpuk baris yang berbunyi "12000 → 12000".
     */
    private void auditBasePriceChange(Product product, Long before) {
        Long after = product.getBasePrice();
        if (java.util.Objects.equals(before, after)) {
            return;
        }
        auditLogPublisher.publish("products", product.getId(), "UPDATE",
                basePriceSnapshot(product, before), basePriceSnapshot(product, after),
                "Harga dasar " + product.getSku() + ": " + before + " → " + after);
    }

    /**
     * SKU dan nama ikut di kedua sisi sebagai PENANDA, bukan sebagai field yang dijejaki:
     * baris audit yang hanya berisi angka berhenti bisa dibaca begitu produknya dihapus.
     */
    private Map<String, Object> basePriceSnapshot(Product product, Long basePrice) {
        return AuditSnapshot.of()
                .put("sku", product.getSku())
                .put("name", product.getName())
                .put("basePrice", basePrice)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ProductResponse> list(UUID categoryId, String search, Boolean isActive,
                                              Pageable pageable) {
        String params = categoryId + ";" + search + ";" + isActive + ";" + PageResponses.params(pageable);
        return cache.list(RES_PRODUCTS, params, PAGE_TYPE,
                () -> PageResponses.from(productRepository
                        .search(categoryId, likePattern(search), isActive, pageable)
                        .map(this::toResponse)));
    }

    @Override
    @Transactional(readOnly = true)
    public ProductResponse get(UUID id) {
        return toResponse(find(id));
    }

    @Override
    @Transactional
    public ProductResponse create(ProductRequest request) {
        Category category = findCategory(request.categoryId());
        String sku = resolveSku(request.sku(), category);
        if (productRepository.skuTaken(sku)) {
            throw duplicateSku(sku);
        }
        Product product = new Product();
        product.setSku(sku);
        apply(product, category, request);
        ProductResponse response = toResponse(productRepository.save(product));
        cache.bumpVersion(RES_PRODUCTS);
        log.info("Produk {} ({}) dibuat", response.name(), response.sku());
        return response;
    }

    @Override
    @Transactional
    public ProductResponse update(UUID id, ProductRequest request) {
        Product product = find(id);
        Category category = findCategory(request.categoryId());
        // SKU kosong pada PUT = pertahankan kode lama, BUKAN minta nomor baru: mengganti
        // kode produk yang sudah tercetak di kemasan dan nota bukan efek samping yang
        // pantas dari sekadar menyimpan form.
        String sku = request.sku() == null || request.sku().isBlank()
                ? product.getSku()
                : request.sku().trim();
        if (!sku.equalsIgnoreCase(product.getSku()) && productRepository.skuTakenByOther(sku, id)) {
            throw duplicateSku(sku);
        }
        product.setSku(sku);
        Long basePriceBefore = product.getBasePrice();
        apply(product, category, request);
        cache.bumpVersion(RES_PRODUCTS);
        cache.evict(MasterDataCache.productKey(id));
        auditBasePriceChange(product, basePriceBefore);
        return toResponse(product);
    }

    @Override
    @Transactional
    public ProductResponse updateStatus(UUID id, boolean isActive) {
        Product product = find(id);
        product.setActive(isActive);
        cache.bumpVersion(RES_PRODUCTS);
        cache.evict(MasterDataCache.productKey(id));
        log.info("Produk {} di-{}", product.getSku(), isActive ? "aktifkan" : "nonaktifkan");
        return toResponse(product);
    }

    @Override
    @Transactional
    public void delete(UUID id) {
        Product product = find(id);
        productRepository.delete(product);
        // prices ikut: list harga menyaring produk terhapus, jadi kontennya berubah.
        cache.bumpVersion(RES_PRODUCTS, RES_PRICES);
        cache.evict(MasterDataCache.productKey(id));
        log.info("Produk {} dihapus (soft)", product.getSku());
    }

    /** Kontrak lintas modul (ProductClient) — di-cache per-entity. */
    @Override
    @Transactional(readOnly = true)
    public Optional<ProductClientResponse> getProduct(UUID productId) {
        return cache.entity(MasterDataCache.productKey(productId), ProductClientResponse.class,
                () -> productRepository.findById(productId).map(ProductServiceImpl::toClientResponse));
    }

    /**
     * Batch (ProductClient) — SATU query {@code findAllById} untuk semua id,
     * bukan N× getProduct: dipakai stock mengisi productName sehalaman balance
     * / low-stock (anti N+1 lintas modul). Sengaja tanpa per-entity cache:
     * satu round-trip DB sudah optimal, dan hasil parsial (produk terhapus)
     * cukup dibiarkan hilang dari map.
     */
    @Override
    @Transactional(readOnly = true)
    public Map<UUID, ProductClientResponse> getProducts(Collection<UUID> productIds) {
        if (productIds == null || productIds.isEmpty()) {
            return Map.of();
        }
        return productRepository.findAllById(productIds).stream()
                .map(ProductServiceImpl::toClientResponse)
                .collect(Collectors.toMap(ProductClientResponse::id, r -> r));
    }

    /** Kontrak lintas modul (ProductClient) — tanpa cache: dipakai forecast, bukan jalur panas. */
    @Override
    @Transactional(readOnly = true)
    public java.util.List<ProductClientResponse> listActiveProducts() {
        return productRepository.findByIsActiveTrue().stream()
                .map(ProductServiceImpl::toClientResponse)
                .toList();
    }

    /**
     * {@code p.getCategory().getId()} SENGAJA tanpa {@code join fetch}: pada proxy malas
     * Hibernate, membaca IDENTIFIER-nya saja tidak menginisialisasi proxy dan karena itu
     * tidak menghasilkan query kedua. Yang tidak boleh ditambahkan di sini adalah
     * {@code getCategory().getName()} — itu menyentuh field biasa, dan pada
     * {@link #listActiveProducts()} maupun {@link #getProducts} ia berubah menjadi satu
     * query per produk tanpa satu pun perulangan yang terlihat di kode.
     */
    private static ProductClientResponse toClientResponse(Product p) {
        return new ProductClientResponse(p.getId(), p.getSku(), p.getName(),
                p.getCategory().getId(), p.getBasePrice(), p.getUnit(),
                p.isActive(), p.getLowStockThreshold());
    }

    private Product find(UUID id) {
        return productRepository.findByIdWithCategory(id)
                .orElseThrow(() -> new ResourceNotFoundException("Produk " + id + " tidak ditemukan"));
    }

    private Category findCategory(UUID categoryId) {
        return categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Kategori " + categoryId + " tidak ditemukan"));
    }

    private static BusinessException duplicateSku(String sku) {
        return new BusinessException(ErrorCode.DUPLICATE_RESOURCE,
                "Produk dengan SKU " + sku + " sudah ada. Kode SKU tidak bisa dipakai ulang, "
                        + "termasuk milik produk yang pernah dihapus.");
    }

    /**
     * SKU dari permintaan, atau nomor otomatis bila kosong.
     *
     * <p>Nomor dibuat DI SINI — di dalam transaksi simpan — bukan lewat endpoint
     * "pesan nomor" yang dipanggil saat form dibuka: form yang ditinggal akan
     * meninggalkan lubang nomor permanen, dan dua owner yang membuka form bersamaan
     * memegang nomor yang sama sampai salah satunya gagal menyimpan.</p>
     */
    private String resolveSku(String requested, Category category) {
        if (requested != null && !requested.isBlank()) {
            return requested.trim();
        }
        String prefix = category.getSkuPrefix();
        productRepository.lockSkuSequence(prefix);
        int next = productRepository.highestSkuSeq(prefix) + 1;
        return "%s-%04d".formatted(prefix, next);
    }

    private void apply(Product product, Category category, ProductRequest request) {
        product.setName(request.name());
        product.setCategory(category);
        product.setBasePrice(request.basePrice());
        if (request.unit() != null) {
            product.setUnit(request.unit());
        }
        if (request.lowStockThreshold() != null) {
            product.setLowStockThreshold(request.lowStockThreshold());
        }
        product.setDescription(request.description());
    }

    private ProductResponse toResponse(Product product) {
        return new ProductResponse(product.getId(), product.getSku(), product.getName(),
                product.getCategory().getId(), product.getCategory().getName(),
                product.getBasePrice(), product.getUnit(), product.getLowStockThreshold(),
                product.isActive(), product.getDescription());
    }

    /** Pattern lowercase siap pakai — parameter null di lower() bikin PG gagal infer tipe. */
    private String likePattern(String search) {
        return search == null || search.isBlank()
                ? null : "%" + search.trim().toLowerCase() + "%";
    }
}
