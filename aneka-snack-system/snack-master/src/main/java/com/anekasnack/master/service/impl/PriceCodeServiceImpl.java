package com.anekasnack.master.service.impl;

import com.anekasnack.master.entity.PriceCode;
import com.anekasnack.master.entity.PriceCodeItem;
import com.anekasnack.master.entity.Product;
import com.anekasnack.master.model.PriceCodeItemRequest;
import com.anekasnack.master.model.PriceCodeItemResponse;
import com.anekasnack.master.model.PriceCodeRequest;
import com.anekasnack.master.model.PriceCodeResponse;
import com.anekasnack.master.repository.IdCount;
import com.anekasnack.master.repository.OutletRepository;
import com.anekasnack.master.repository.PriceCodeItemRepository;
import com.anekasnack.master.repository.PriceCodeRepository;
import com.anekasnack.master.repository.ProductRepository;
import com.anekasnack.master.service.PriceCodeService;
import com.anekasnack.master.service.cache.MasterDataCache;
import com.anekasnack.common.event.AuditLogPublisher;
import com.anekasnack.common.event.AuditSnapshot;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.platform.client.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import static com.anekasnack.master.service.cache.MasterDataCache.RES_PRICES;

/**
 * Price code — daftar harga bernama (API_CONTRACT §4.6, FR-PRICE-01).
 *
 * <p>Menggantikan harga per pasangan (outlet, produk): harga ditetapkan per GOLONGAN
 * pelanggan, dan outlet di-assign ke satu code. Isi sebuah code boleh SEBAGIAN —
 * produk yang tidak terdaftar memakai {@code products.base_price}.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PriceCodeServiceImpl implements PriceCodeService {

    private static final TypeReference<PageResponse<PriceCodeResponse>> PAGE_TYPE =
            new TypeReference<>() {
            };
    private static final TypeReference<List<PriceCodeItemResponse>> ITEM_LIST_TYPE =
            new TypeReference<>() {
            };

    private final AuditLogPublisher auditLogPublisher;
    private final PriceCodeRepository priceCodeRepository;
    private final PriceCodeItemRepository itemRepository;
    private final ProductRepository productRepository;
    private final OutletRepository outletRepository;
    private final MasterDataCache cache;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<PriceCodeResponse> list(String search, Pageable pageable) {
        String params = search + ";" + PageResponses.params(pageable);
        return cache.list(RES_PRICES, params, PAGE_TYPE, () -> {
            Page<PriceCode> page = priceCodeRepository.search(likePattern(search), pageable);
            List<UUID> ids = page.getContent().stream().map(PriceCode::getId).toList();
            // Dua query agregat untuk SELURUH halaman, bukan dua per baris.
            Map<UUID, Long> itemCounts = totals(itemRepository.countByPriceCodeIds(ids), ids);
            Map<UUID, Long> outletCounts = totals(outletRepository.countByPriceCodeIds(ids), ids);
            return PageResponses.from(page.map(pc -> toResponse(pc,
                    itemCounts.getOrDefault(pc.getId(), 0L),
                    outletCounts.getOrDefault(pc.getId(), 0L),
                    null)));
        });
    }

    @Override
    @Transactional(readOnly = true)
    public PriceCodeResponse get(UUID id) {
        PriceCode priceCode = find(id);
        List<PriceCodeItem> items = itemRepository.findByPriceCodeId(id);
        return toResponse(priceCode, items.size(), countOutlets(id),
                items.stream().map(this::toItemResponse).toList());
    }

    @Override
    @Transactional
    public PriceCodeResponse create(PriceCodeRequest request) {
        ensureCodeAvailable(request.code(), null);
        PriceCode priceCode = new PriceCode();
        apply(priceCode, request);
        // saveAndFlush: @CreationTimestamp baru terisi saat flush — tanpa ini
        // createdAt di response create selalu null.
        PriceCodeResponse response =
                toResponse(priceCodeRepository.saveAndFlush(priceCode), 0L, 0L, List.of());
        cache.bumpVersion(RES_PRICES);
        auditLogPublisher.publish("price_codes", priceCode.getId(), "CREATE",
                null, auditSnapshot(priceCode),
                "Golongan harga '" + priceCode.getCode() + "' dibuat");
        log.info("Price code {} ({}) dibuat", response.code(), response.name());
        return response;
    }

    @Override
    @Transactional
    public PriceCodeResponse update(UUID id, PriceCodeRequest request) {
        PriceCode priceCode = find(id);
        ensureCodeAvailable(request.code(), id);
        // Potret DULU — entity dirty-checked; memotret sesudah apply() menghasilkan
        // before yang identik dengan after.
        Map<String, Object> before = auditSnapshot(priceCode);
        apply(priceCode, request);
        // priceCodeName menumpang di daftar outlet → versinya ikut naik.
        cache.bumpVersion(RES_PRICES, MasterDataCache.RES_OUTLETS);
        auditLogPublisher.publish("price_codes", id, "UPDATE",
                before, auditSnapshot(priceCode),
                "Golongan harga '" + priceCode.getCode() + "' diubah");
        return toResponse(priceCode, countItems(id), countOutlets(id), null);
    }

    @Override
    @Transactional
    public void delete(UUID id) {
        PriceCode priceCode = find(id);
        if (outletRepository.existsByPriceCodeId(id)) {
            // 400, bukan 409: ini bukan bentrok identitas melainkan urutan kerja yang
            // belum dipenuhi — pola yang sama dengan CategoryServiceImpl.delete.
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Price code masih dipakai outlet, pindahkan outletnya dulu");
        }
        // Item ikut terhapus lewat ON DELETE CASCADE hanya bila baris induknya benar-benar
        // hilang; di sini induknya di-SOFT delete, jadi isinya dibuang eksplisit supaya
        // tidak tertinggal sebagai harga yatim yang tak terlihat dari mana pun.
        List<PriceCodeItem> items = itemRepository.findByPriceCodeId(id);
        itemRepository.deleteByPriceCodeId(id);
        evictItems(id, items.stream().map(i -> i.getProduct().getId()).toList());

        Map<String, Object> before = auditSnapshot(priceCode);
        priceCodeRepository.delete(priceCode);
        cache.bumpVersion(RES_PRICES, MasterDataCache.RES_OUTLETS);
        auditLogPublisher.publish("price_codes", id, "DELETE",
                before, null, "Golongan harga '" + priceCode.getCode() + "' dihapus");
        log.info("Price code {} dihapus (soft)", priceCode.getCode());
    }

    /**
     * Replace penuh. Yang dikirim ditulis ulang, yang tidak dikirim DIHAPUS — itulah
     * satu-satunya cara membatalkan harga khusus, dan layar menyebutnya begitu
     * ("kosongkan isian = pakai harga dasar").
     */
    @Override
    @Transactional
    public PriceCodeResponse replaceItems(UUID id, PriceCodeItemRequest request) {
        PriceCode priceCode = find(id);

        // Produk yang harganya berubah = gabungan isi LAMA dan BARU: yang dihapus juga
        // berubah harganya (kembali ke base price), jadi kuncinya wajib ikut dibuang.
        Set<UUID> touched = new HashSet<>();
        List<PriceCodeItem> existing = itemRepository.findByPriceCodeId(id);
        existing.forEach(item -> touched.add(item.getProduct().getId()));
        List<Map<String, Object>> beforeItems = existing.stream()
                .map(item -> priceItemSnapshot(item.getProduct(), item.getPrice()))
                .toList();

        itemRepository.deleteByPriceCodeId(id);
        // flush eksplisit: delete + insert pada pasangan (price_code_id, product_id) yang
        // sama akan menabrak UNIQUE bila Hibernate menunda DELETE-nya sampai commit.
        itemRepository.flush();

        Set<UUID> seen = new HashSet<>();
        List<Map<String, Object>> afterItems = new ArrayList<>();
        for (PriceCodeItemRequest.Item item : request.items()) {
            if (!seen.add(item.productId())) {
                throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Produk " + item.productId() + " dikirim lebih dari sekali");
            }
            Product product = productRepository.findById(item.productId())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Produk " + item.productId() + " tidak ditemukan"));
            PriceCodeItem row = new PriceCodeItem();
            row.setPriceCode(priceCode);
            row.setProduct(product);
            row.setPrice(item.price());
            itemRepository.save(row);
            touched.add(product.getId());
            afterItems.add(priceItemSnapshot(product, item.price()));
        }

        evictItems(id, touched);
        cache.bumpVersion(RES_PRICES);
        /*
         * Inilah perubahan HARGA yang sebenarnya — `update` di atas hanya menyentuh nama
         * dan keterangan golongannya. Jejak yang mencatat penggantian nama tapi diam saat
         * harga jual berganti akan diam persis pada perubahan yang paling mungkin
         * disengketakan.
         *
         * `summary` berupa CACAHAN, bukan daftar: kolomnya dipotong 255 karakter, dan
         * daftar yang terpotong di tengah lebih menyesatkan daripada angka. Rinciannya
         * tetap utuh di before/after, yang tidak punya batas panjang.
         */
        auditLogPublisher.publish("price_codes", id, "UPDATE",
                Map.of("items", beforeItems), Map.of("items", afterItems),
                "Isi golongan harga '" + priceCode.getCode() + "' diganti: "
                        + beforeItems.size() + " → " + afterItems.size() + " produk");
        log.info("Isi price code {} diganti: {} produk berharga khusus",
                priceCode.getCode(), request.items().size());
        return get(id);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PriceCodeItemResponse> itemsByProduct(UUID productId) {
        return cache.list(RES_PRICES, "byProduct;" + productId, ITEM_LIST_TYPE,
                () -> itemRepository.findByProductId(productId).stream()
                        .map(this::toItemResponse)
                        .toList());
    }

    // ── Penolong ─────────────────────────────────────────────────────────────

    /** Potret golongan harga untuk jejak audit (FR-AUDIT-01). */
    private Map<String, Object> auditSnapshot(PriceCode priceCode) {
        return AuditSnapshot.of()
                .put("code", priceCode.getCode())
                .put("name", priceCode.getName())
                .put("description", priceCode.getDescription())
                .put("active", priceCode.isActive())
                .build();
    }

    /**
     * Satu baris harga. SKU dan nama produk ikut, bukan hanya {@code productId}: jejak
     * yang hanya berisi UUID berhenti terbaca oleh manusia mana pun, dan yang membaca
     * baris audit harga adalah orang yang sedang menyelesaikan sengketa.
     */
    private Map<String, Object> priceItemSnapshot(Product product, Long price) {
        return AuditSnapshot.of()
                .put("sku", product.getSku())
                .put("productName", product.getName())
                .put("price", price)
                .build();
    }

    private PriceCode find(UUID id) {
        return priceCodeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Price code " + id + " tidak ditemukan"));
    }

    private void ensureCodeAvailable(String code, UUID selfId) {
        priceCodeRepository.findByCodeIgnoreCase(code.trim())
                .filter(existing -> !existing.getId().equals(selfId))
                .ifPresent(existing -> {
                    throw new BusinessException(ErrorCode.DUPLICATE_RESOURCE,
                            "Price code dengan kode '" + code + "' sudah ada");
                });
    }

    private void apply(PriceCode priceCode, PriceCodeRequest request) {
        priceCode.setCode(request.code().trim().toUpperCase());
        priceCode.setName(request.name().trim());
        priceCode.setDescription(request.description());
    }

    /** Buang harga per (price code, produk) yang berubah — lihat MasterDataCache.priceCodeItemKey. */
    private void evictItems(UUID priceCodeId, Collection<UUID> productIds) {
        productIds.forEach(productId ->
                cache.evict(MasterDataCache.priceCodeItemKey(priceCodeId, productId)));
    }

    private long countItems(UUID id) {
        return totals(itemRepository.countByPriceCodeIds(List.of(id)), List.of(id))
                .getOrDefault(id, 0L);
    }

    private long countOutlets(UUID id) {
        return totals(outletRepository.countByPriceCodeIds(List.of(id)), List.of(id))
                .getOrDefault(id, 0L);
    }

    /** {@code in ()} kosong bukan SQL yang sah — halaman kosong berhenti di sini. */
    private Map<UUID, Long> totals(List<IdCount> rows, List<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        return rows.stream().collect(Collectors.toMap(IdCount::id, IdCount::total, (a, b) -> a));
    }

    private PriceCodeResponse toResponse(PriceCode priceCode, long itemCount, long outletCount,
                                         List<PriceCodeItemResponse> items) {
        return new PriceCodeResponse(priceCode.getId(), priceCode.getCode(), priceCode.getName(),
                priceCode.getDescription(), priceCode.isActive(), itemCount, outletCount,
                priceCode.getCreatedAt(), items);
    }

    private PriceCodeItemResponse toItemResponse(PriceCodeItem item) {
        PriceCode priceCode = item.getPriceCode();
        Product product = item.getProduct();
        return new PriceCodeItemResponse(priceCode.getId(), priceCode.getCode(),
                priceCode.getName(), product.getId(), product.getSku(), product.getName(),
                item.getPrice());
    }

    /** Pattern lowercase siap pakai — parameter null di lower() bikin PG gagal infer tipe. */
    private String likePattern(String search) {
        return search == null || search.isBlank()
                ? null : "%" + search.trim().toLowerCase() + "%";
    }
}
