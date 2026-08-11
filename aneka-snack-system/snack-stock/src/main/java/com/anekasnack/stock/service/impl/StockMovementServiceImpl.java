package com.anekasnack.stock.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.stock.entity.StockBalance;
import com.anekasnack.stock.entity.StockLocation;
import com.anekasnack.stock.entity.StockMovement;
import com.anekasnack.stock.entity.StockMovementRef;
import com.anekasnack.stock.model.CreateStockMovementRequest;
import com.anekasnack.stock.model.StockMovementResponse;
import com.anekasnack.stock.repository.StockBalanceRepository;
import com.anekasnack.stock.repository.StockMovementRepository;
import com.anekasnack.stock.service.StockLookup;
import com.anekasnack.stock.service.StockMovementService;
import com.anekasnack.stock.service.cache.StockDataCache;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;

import static com.anekasnack.stock.service.cache.StockDataCache.RES_BALANCES;
import static com.anekasnack.stock.service.cache.StockDataCache.RES_MOVEMENTS;

/**
 * Single source of truth mutasi stock_balances (DB_SCHEMA §11.2). Setiap
 * pergerakan melewati {@link #move} — kunci pesimistik saldo, stok kurang →
 * 422 STOCK_INSUFFICIENT.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StockMovementServiceImpl implements StockMovementService {

    private static final TypeReference<PageResponse<StockMovementResponse>> PAGE_TYPE =
            new TypeReference<>() {
            };

    private final StockMovementRepository movementRepository;
    private final StockBalanceRepository balanceRepository;
    private final StockLookup lookup;
    private final StockDataCache cache;

    @Override
    public StockMovement move(MovementCommand cmd) {
        LocalDateTime now = LocalDateTime.now();
        if (cmd.fromLocation() != null) {
            StockBalance from = balanceRepository
                    .findForUpdate(cmd.productId(), cmd.fromLocation().getId(), cmd.condition())
                    .orElseThrow(() -> insufficient(0, cmd));
            if (from.getQty() < cmd.qty()) {
                throw insufficient(from.getQty(), cmd);
            }
            from.setQty(from.getQty() - cmd.qty());
            from.setLastMovementAt(now);
        }
        if (cmd.toLocation() != null) {
            StockBalance to = balanceRepository
                    .findForUpdate(cmd.productId(), cmd.toLocation().getId(), cmd.condition())
                    .orElseGet(() -> newBalance(cmd.productId(), cmd.toLocation(), cmd.condition()));
            to.setQty(to.getQty() + cmd.qty());
            to.setLastMovementAt(now);
            balanceRepository.save(to);
        }
        StockMovement movement = new StockMovement();
        movement.setProductId(cmd.productId());
        movement.setFromLocation(cmd.fromLocation());
        movement.setToLocation(cmd.toLocation());
        movement.setQty(cmd.qty());
        movement.setCondition(cmd.condition());
        movement.setMovementType(cmd.movementType());
        movement.setRefType(cmd.refType());
        movement.setRefId(cmd.refId());
        movement.setDocNo(cmd.docNo());
        movement.setNotes(cmd.notes());
        movement.setCreatedByUserId(cmd.actorId());
        movement.setCreatedTz(cmd.createdTz());
        return movementRepository.save(movement);
    }

    @Override
    @Transactional
    public StockMovementResponse createManual(CreateStockMovementRequest req, UUID actorId) {
        lookup.ensureProductExists(req.productId());
        StockLocation from = req.fromLocationId() == null ? null : lookup.resolveLocation(req.fromLocationId());
        StockLocation to = req.toLocationId() == null ? null : lookup.resolveLocation(req.toLocationId());
        if (from == null && to == null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "fromLocationId atau toLocationId minimal salah satu wajib diisi");
        }
        // Movement manual memang tanpa dokumen — docNo null, dan layar riwayat
        // menampilkan label jenisnya sebagai gantinya.
        StockMovement movement = move(new MovementCommand(req.productId(), from, to, req.qty(),
                req.condition(), req.movementType(), req.refType(), null, null, actorId,
                req.notes(), req.createdTz()));
        cache.bumpVersion(RES_MOVEMENTS, RES_BALANCES);
        log.info("Movement {} {} qty {} produk {} dicatat", movement.getMovementType(),
                movement.getRefType(), movement.getQty(), movement.getProductId());
        return toResponse(movement);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<StockMovementResponse> list(UUID productId, UUID locationId, StockMovementRef refType,
                                                    LocalDate dateFrom, LocalDate dateTo, Pageable pageable) {
        String params = productId + ";" + locationId + ";" + refType + ";" + dateFrom + ";" + dateTo
                + ";" + PageResponses.params(pageable);
        return cache.list(RES_MOVEMENTS, params, PAGE_TYPE, () -> PageResponses.from(
                movementRepository.search(productId, locationId, refType,
                        startOfDay(dateFrom), endOfDay(dateTo), pageable).map(this::toResponse)));
    }

    private BusinessException insufficient(int available, MovementCommand cmd) {
        return new BusinessException(ErrorCode.STOCK_INSUFFICIENT,
                "Stok " + cmd.condition() + " di lokasi asal tidak cukup (" + available
                        + " < " + cmd.qty() + ")");
    }

    private StockBalance newBalance(UUID productId, StockLocation location,
                                    com.anekasnack.stock.client.StockCondition condition) {
        StockBalance balance = new StockBalance();
        balance.setProductId(productId);
        balance.setLocation(location);
        balance.setCondition(condition);
        balance.setQty(0);
        return balance;
    }

    /** getId() pada proxy lazy tidak memicu load — tanpa N+1. */
    private StockMovementResponse toResponse(StockMovement m) {
        return new StockMovementResponse(m.getId(), m.getProductId(),
                m.getFromLocation() == null ? null : m.getFromLocation().getId(),
                m.getToLocation() == null ? null : m.getToLocation().getId(),
                m.getQty(), m.getCondition(), m.getMovementType(), m.getRefType(),
                m.getRefId(), m.getDocNo(), m.getNotes(), m.getCreatedAt(), m.getCreatedTz());
    }

    private static LocalDateTime startOfDay(LocalDate date) {
        return date == null ? null : date.atStartOfDay();
    }

    private static LocalDateTime endOfDay(LocalDate date) {
        return date == null ? null : date.atTime(LocalTime.MAX);
    }
}
