package com.anekasnack.stock.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.model.LowStockItemResponse;
import com.anekasnack.stock.model.StockBalanceResponse;
import com.anekasnack.stock.model.StockSummaryResponse;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.UUID;

/** Saldo stok (API_CONTRACT §5.3). */
public interface StockBalanceService {

    /** GET /stock/balances — berfilter, paginated; nama produk & lokasi ter-join. */
    PageResponse<StockBalanceResponse> list(UUID locationId, UUID productId, StockCondition condition,
                                            Pageable pageable);

    /** GET /stock/balances/low-stock — qty GOOD di gudang &lt; low_stock_threshold. */
    List<LowStockItemResponse> lowStock();

    /** GET /stock/balances/summary — total layak jual vs rusak untuk satu produk. */
    StockSummaryResponse summary(UUID productId);
}
