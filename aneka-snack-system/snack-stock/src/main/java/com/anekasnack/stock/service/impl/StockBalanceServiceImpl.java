package com.anekasnack.stock.service.impl;

import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.entity.StockBalance;
import com.anekasnack.stock.model.LowStockItemResponse;
import com.anekasnack.stock.model.StockBalanceResponse;
import com.anekasnack.stock.model.StockSummaryResponse;
import com.anekasnack.stock.repository.StockBalanceRepository;
import com.anekasnack.stock.repository.projection.ProductQty;
import com.anekasnack.stock.service.StockBalanceService;
import com.anekasnack.stock.service.cache.StockDataCache;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import static com.anekasnack.stock.service.cache.StockDataCache.RES_BALANCES;

/** Saldo stok (API_CONTRACT §5.3). Nama produk di-batch (anti N+1 lintas modul). */
@Slf4j
@Service
@RequiredArgsConstructor
public class StockBalanceServiceImpl implements StockBalanceService {

    private static final TypeReference<PageResponse<StockBalanceResponse>> PAGE_TYPE =
            new TypeReference<>() {
            };
    private static final TypeReference<List<LowStockItemResponse>> LOW_STOCK_TYPE =
            new TypeReference<>() {
            };
    private static final TypeReference<StockSummaryResponse> SUMMARY_TYPE =
            new TypeReference<>() {
            };

    private final StockBalanceRepository balanceRepository;
    private final ProductClient productClient;
    private final StockDataCache cache;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<StockBalanceResponse> list(UUID locationId, UUID productId, StockCondition condition,
                                                   Pageable pageable) {
        String params = locationId + ";" + productId + ";" + condition + ";" + PageResponses.params(pageable);
        return cache.list(RES_BALANCES, params, PAGE_TYPE, () -> {
            Page<StockBalance> page = balanceRepository.search(locationId, productId, condition, pageable);
            // Satu batch produk untuk seluruh halaman — bukan getProduct per baris.
            Set<UUID> productIds = page.getContent().stream()
                    .map(StockBalance::getProductId).collect(Collectors.toSet());
            Map<UUID, ProductClientResponse> products = productClient.getProducts(productIds);
            return PageResponses.from(page.map(b -> toResponse(b, products)));
        });
    }

    @Override
    @Transactional(readOnly = true)
    public List<LowStockItemResponse> lowStock() {
        return cache.list(RES_BALANCES, "low-stock", LOW_STOCK_TYPE, () -> {
            List<ProductQty> sums = balanceRepository.sumGoodQtyPerProductInWarehouse();
            Map<UUID, ProductClientResponse> products = productClient.getProducts(
                    sums.stream().map(ProductQty::productId).toList());
            return sums.stream()
                    .flatMap(s -> {
                        ProductClientResponse p = products.get(s.productId());
                        // Produk tak dikenal/terhapus atau qty >= ambang → bukan low-stock.
                        if (p == null || s.qty() >= p.lowStockThreshold()) {
                            return java.util.stream.Stream.empty();
                        }
                        return java.util.stream.Stream.of(new LowStockItemResponse(
                                s.productId(), p.name(), (int) s.qty(), p.lowStockThreshold()));
                    })
                    .toList();
        });
    }

    @Override
    @Transactional(readOnly = true)
    public StockSummaryResponse summary(UUID productId) {
        // Ikut cache list ber-versi RES_BALANCES: setiap movement sudah memanggil
        // bumpVersion(RES_BALANCES), jadi ringkasan ini otomatis basi bersamaan
        // dengan daftar saldonya — tanpa jalur invalidasi kedua yang bisa lupa.
        return cache.list(RES_BALANCES, "summary:" + productId, SUMMARY_TYPE, () -> {
            StockSummaryResponse summary = balanceRepository.summarize(productId);
            // Produk tanpa satu pun baris saldo bukan kesalahan — ia hanya belum pernah
            // diproduksi. Nol di semua kolom, bukan 404.
            return summary == null ? new StockSummaryResponse(productId, 0, 0, 0) : summary;
        });
    }

    private StockBalanceResponse toResponse(StockBalance b, Map<UUID, ProductClientResponse> products) {
        ProductClientResponse product = products.get(b.getProductId());
        return new StockBalanceResponse(
                b.getProductId(), product == null ? null : product.name(),
                b.getLocation().getId(), b.getLocation().getName(), b.getLocation().getType(),
                b.getCondition(), b.getQty(), b.getLastMovementAt());
    }
}
