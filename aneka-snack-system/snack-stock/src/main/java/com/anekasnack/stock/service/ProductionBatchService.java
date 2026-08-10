package com.anekasnack.stock.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.stock.model.CreateProductionBatchRequest;
import com.anekasnack.stock.model.ProductionBatchResponse;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.UUID;

/** Batch produksi (API_CONTRACT §5.1). */
public interface ProductionBatchService {

    /** POST /production-batches → simpan batch + movement IN GOOD ke gudang. */
    ProductionBatchResponse create(CreateProductionBatchRequest request, UUID actorId);

    /** GET /production-batches — berfilter, paginated. */
    PageResponse<ProductionBatchResponse> list(UUID productId, LocalDate dateFrom, LocalDate dateTo,
                                               Pageable pageable);
}
