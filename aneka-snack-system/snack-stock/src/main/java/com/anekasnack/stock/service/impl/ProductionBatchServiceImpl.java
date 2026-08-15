package com.anekasnack.stock.service.impl;

import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.entity.ProductionBatch;
import com.anekasnack.stock.entity.StockLocation;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.stock.model.CreateProductionBatchRequest;
import com.anekasnack.stock.model.ProductionBatchResponse;
import com.anekasnack.stock.repository.ProductionBatchRepository;
import com.anekasnack.stock.service.ProductionBatchService;
import com.anekasnack.stock.service.StockLookup;
import com.anekasnack.stock.service.StockMovementService;
import com.anekasnack.stock.service.StockMovementService.MovementCommand;
import com.anekasnack.stock.service.cache.StockDataCache;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;

import java.time.LocalDate;
import java.util.UUID;

import static com.anekasnack.stock.service.cache.StockDataCache.RES_BALANCES;
import static com.anekasnack.stock.service.cache.StockDataCache.RES_BATCHES;
import static com.anekasnack.stock.service.cache.StockDataCache.RES_MOVEMENTS;

/** Batch produksi (API_CONTRACT §5.1). Side effect: movement IN GOOD ke gudang. */
@Slf4j
@Service
@RequiredArgsConstructor
public class ProductionBatchServiceImpl implements ProductionBatchService {

    private static final TypeReference<PageResponse<ProductionBatchResponse>> PAGE_TYPE =
            new TypeReference<>() {
            };

    private final ProductionBatchRepository batchRepository;
    private final StockMovementService movementService;
    private final StockLookup lookup;
    private final DocumentNumberClient documentNumberClient;
    private final StockDataCache cache;

    @Override
    @Transactional
    public ProductionBatchResponse create(CreateProductionBatchRequest req, UUID actorId) {
        lookup.ensureProductExists(req.productId());
        StockLocation warehouse = lookup.resolveLocation(req.warehouseLocationId());

        // docNo di dalam transaksi: rollback dokumen ikut rollback sequence (§8.5).
        ProductionBatch batch = new ProductionBatch();
        batch.setDocNo(documentNumberClient.next("PB"));
        batch.setProductId(req.productId());
        batch.setQty(req.qty());
        batch.setBatchCode(req.batchCode());
        batch.setProductionDate(req.productionDate());
        batch.setExpiryDate(req.expiryDate());
        batch.setNotes(req.notes());
        batch.setWarehouseLocation(warehouse);
        batch.setCreatedByUserId(actorId);
        batch.setCreatedTz(req.createdTz());
        // saveAndFlush agar @CreationTimestamp terisi untuk response create.
        ProductionBatch saved = batchRepository.saveAndFlush(batch);

        // Side effect: naikkan saldo GOOD di gudang lewat jalur mutasi tunggal.
        // Zona movement DIWARISI dari batch, bukan dibaca dari server (yang selalu UTC):
        // mutasi dan dokumen yang melahirkannya harus tampil pada jam yang sama.
        movementService.move(new MovementCommand(saved.getProductId(), null, warehouse, saved.getQty(),
                StockCondition.GOOD, StockMovementType.IN, StockMovementRef.PRODUCTION, saved.getId(),
                saved.getDocNo(), actorId, null, saved.getCreatedTz()));

        cache.bumpVersion(RES_BATCHES, RES_MOVEMENTS, RES_BALANCES);
        log.info("Batch produksi {} ({} unit produk {}) dibuat", saved.getDocNo(), saved.getQty(),
                saved.getProductId());
        return toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ProductionBatchResponse> list(UUID productId, LocalDate dateFrom, LocalDate dateTo,
                                                      Pageable pageable) {
        String params = productId + ";" + dateFrom + ";" + dateTo + ";" + PageResponses.params(pageable);
        return cache.list(RES_BATCHES, params, PAGE_TYPE, () -> PageResponses.from(
                batchRepository.search(productId, dateFrom, dateTo, pageable).map(this::toResponse)));
    }

    private ProductionBatchResponse toResponse(ProductionBatch b) {
        return new ProductionBatchResponse(b.getId(), b.getDocNo(), b.getProductId(), b.getQty(),
                b.getBatchCode(), b.getProductionDate(), b.getExpiryDate(), b.getCreatedAt(),
                b.getCreatedTz());
    }
}
