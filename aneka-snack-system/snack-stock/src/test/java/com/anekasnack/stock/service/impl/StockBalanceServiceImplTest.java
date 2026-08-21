package com.anekasnack.stock.service.impl;

import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.stock.model.LowStockItemResponse;
import com.anekasnack.stock.repository.StockBalanceRepository;
import com.anekasnack.stock.repository.projection.ProductQty;
import com.anekasnack.stock.service.cache.StockDataCache;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StockBalanceServiceImplTest {

    @Mock
    private StockBalanceRepository balanceRepository;
    @Mock
    private ProductClient productClient;
    @Mock
    private StockDataCache cache;

    @InjectMocks
    private StockBalanceServiceImpl service;

    private final UUID lowProduct = UUID.randomUUID();
    private final UUID okProduct = UUID.randomUUID();

    @SuppressWarnings("unchecked")
    private void stubCacheBypass() {
        when(cache.list(anyString(), anyString(), any(), any()))
                .thenAnswer(inv -> ((Supplier<Object>) inv.getArgument(3)).get());
    }

    @Test
    void lowStockHanyaProdukDiBawahAmbang() {
        stubCacheBypass();
        when(balanceRepository.sumGoodQtyPerProductInWarehouse()).thenReturn(List.of(
                new ProductQty(lowProduct, 10), new ProductQty(okProduct, 500)));
        when(productClient.getProducts(anyCollection())).thenReturn(Map.of(
                lowProduct, new ProductClientResponse(lowProduct, "KSB", "Keripik Sanjai", null, 12000L, "pcs", true, 50),
                okProduct, new ProductClientResponse(okProduct, "KKL", "Karak Kaliang", null, 10000L, "pcs", true, 30)));

        List<LowStockItemResponse> result = service.lowStock();

        assertThat(result).singleElement().satisfies(item -> {
            assertThat(item.productId()).isEqualTo(lowProduct);
            assertThat(item.name()).isEqualTo("Keripik Sanjai");
            assertThat(item.qty()).isEqualTo(10);
            assertThat(item.threshold()).isEqualTo(50);
        });
    }

    @Test
    void lowStockMengabaikanProdukTakDikenal() {
        stubCacheBypass();
        when(balanceRepository.sumGoodQtyPerProductInWarehouse())
                .thenReturn(List.of(new ProductQty(lowProduct, 5)));
        when(productClient.getProducts(anyCollection())).thenReturn(Map.of()); // produk terhapus

        assertThat(service.lowStock()).isEmpty();
    }
}
