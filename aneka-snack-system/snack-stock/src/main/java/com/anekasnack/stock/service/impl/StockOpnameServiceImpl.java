package com.anekasnack.stock.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.entity.OpnameStatus;
import com.anekasnack.stock.entity.StockBalance;
import com.anekasnack.stock.entity.StockLocation;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.stock.entity.StockOpname;
import com.anekasnack.stock.entity.StockOpnameItem;
import com.anekasnack.stock.model.CreateStockOpnameRequest;
import com.anekasnack.stock.model.StockOpnameResponse;
import com.anekasnack.stock.repository.StockBalanceRepository;
import com.anekasnack.stock.repository.StockOpnameItemRepository;
import com.anekasnack.stock.repository.StockOpnameRepository;
import com.anekasnack.stock.service.StockLookup;
import com.anekasnack.stock.service.StockMovementService;
import com.anekasnack.stock.service.StockMovementService.MovementCommand;
import com.anekasnack.stock.service.StockOpnameService;
import com.anekasnack.stock.service.cache.StockDataCache;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import static com.anekasnack.stock.service.cache.StockDataCache.RES_BALANCES;
import static com.anekasnack.stock.service.cache.StockDataCache.RES_MOVEMENTS;
import static com.anekasnack.stock.service.cache.StockDataCache.RES_OPNAMES;

/**
 * Stock opname (API_CONTRACT §5.4): systemQty dari saldo saat opname,
 * discrepancy dihitung kolom generated DB, selisih ≠ 0 → movement ADJUSTMENT
 * lewat jalur mutasi tunggal.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StockOpnameServiceImpl implements StockOpnameService {

    private static final TypeReference<PageResponse<StockOpnameResponse>> PAGE_TYPE =
            new TypeReference<>() {
            };

    private final StockOpnameRepository opnameRepository;
    private final StockOpnameItemRepository itemRepository;
    private final StockBalanceRepository balanceRepository;
    private final StockMovementService movementService;
    private final StockLookup lookup;
    private final ProductClient productClient;
    private final DocumentNumberClient documentNumberClient;
    private final StockDataCache cache;
    private final EntityManager entityManager;

    @Override
    @Transactional
    public StockOpnameResponse create(CreateStockOpnameRequest req, UUID actorId) {
        StockLocation location = lookup.resolveLocation(req.locationId());
        validateNoDuplicateLine(req);
        ensureProductsExist(req);

        StockOpname opname = new StockOpname();
        // docNo di dalam transaksi (§8.5).
        opname.setDocNo(documentNumberClient.next("OP"));
        opname.setLocation(location);
        opname.setOpnameDate(req.opnameDate() != null ? req.opnameDate() : LocalDate.now());
        opname.setTripId(req.tripId());
        opname.setNotes(req.notes());
        opname.setStatus(OpnameStatus.DRAFT);
        opname.setCreatedByUserId(actorId);
        opname.setCreatedTz(req.createdTz());
        StockOpname savedOpname = opnameRepository.saveAndFlush(opname);

        // Kunci & baca SEMUA saldo lokasi dalam satu query (bukan N× per item).
        Map<BalanceKey, Integer> systemQty = balanceRepository.findByLocationForUpdate(location.getId())
                .stream().collect(Collectors.toMap(
                        b -> new BalanceKey(b.getProductId(), b.getCondition()), StockBalance::getQty));

        List<StockOpnameItem> items = new ArrayList<>();
        for (CreateStockOpnameRequest.Item reqItem : req.items()) {
            StockOpnameItem item = new StockOpnameItem();
            item.setOpname(savedOpname);
            item.setProductId(reqItem.productId());
            item.setCondition(reqItem.condition());
            item.setSystemQty(systemQty.getOrDefault(
                    new BalanceKey(reqItem.productId(), reqItem.condition()), 0));
            item.setActualQty(reqItem.actualQty());
            items.add(item);
        }
        // Flush agar DB menghitung kolom generated discrepancy, lalu refresh
        // untuk membacanya kembali (bukti kolom generated dipakai apa adanya).
        itemRepository.saveAllAndFlush(items);
        items.forEach(entityManager::refresh);

        // Koreksi hanya baris yang selisih (discrepancy dari DB).
        for (StockOpnameItem item : items) {
            int discrepancy = item.getDiscrepancy();
            if (discrepancy == 0) {
                continue;
            }
            boolean surplus = discrepancy > 0; // fisik lebih → IN; kurang → OUT
            // Zona movement DIWARISI dari opname, bukan dibaca dari server (yang selalu
            // UTC): koreksi dan dokumen yang melahirkannya harus tampil pada jam sama.
            movementService.move(new MovementCommand(item.getProductId(),
                    surplus ? null : location, surplus ? location : null,
                    Math.abs(discrepancy), item.getCondition(), StockMovementType.ADJUSTMENT,
                    StockMovementRef.OPNAME_ADJUSTMENT, savedOpname.getId(),
                    savedOpname.getDocNo(), actorId,
                    "Koreksi opname " + savedOpname.getDocNo(), savedOpname.getCreatedTz()));
        }

        savedOpname.setStatus(OpnameStatus.COMPLETED);
        savedOpname.setCompletedAt(LocalDateTime.now());
        cache.bumpVersion(RES_OPNAMES, RES_MOVEMENTS, RES_BALANCES);
        log.info("Opname {} selesai: {} item, {} koreksi", savedOpname.getDocNo(), items.size(),
                items.stream().filter(i -> i.getDiscrepancy() != 0).count());
        return toResponse(savedOpname, items);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<StockOpnameResponse> list(Pageable pageable) {
        return cache.list(RES_OPNAMES, PageResponses.params(pageable), PAGE_TYPE, () -> {
            Page<StockOpname> page = opnameRepository.findAll(pageable);
            List<UUID> ids = page.getContent().stream().map(StockOpname::getId).toList();
            // Item sehalaman diambil SEKALI via IN (anti N+1).
            Map<UUID, List<StockOpnameItem>> byOpname = ids.isEmpty() ? Map.of()
                    : itemRepository.findByOpnameIdIn(ids).stream()
                            .collect(Collectors.groupingBy(i -> i.getOpname().getId()));
            return PageResponses.from(page.map(o ->
                    toResponse(o, byOpname.getOrDefault(o.getId(), List.of()))));
        });
    }

    private void validateNoDuplicateLine(CreateStockOpnameRequest req) {
        Set<BalanceKey> seen = req.items().stream()
                .map(i -> new BalanceKey(i.productId(), i.condition()))
                .collect(Collectors.toSet());
        if (seen.size() < req.items().size()) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Item opname memuat kombinasi (produk, kondisi) duplikat");
        }
    }

    private void ensureProductsExist(CreateStockOpnameRequest req) {
        Set<UUID> productIds = req.items().stream()
                .map(CreateStockOpnameRequest.Item::productId).collect(Collectors.toSet());
        Set<UUID> known = productClient.getProducts(productIds).keySet();
        productIds.stream().filter(id -> !known.contains(id)).findFirst().ifPresent(missing -> {
            throw new ResourceNotFoundException("Produk " + missing + " tidak ditemukan");
        });
    }

    private StockOpnameResponse toResponse(StockOpname o, List<StockOpnameItem> items) {
        List<StockOpnameResponse.Item> responseItems = items.stream()
                .map(i -> new StockOpnameResponse.Item(i.getProductId(), i.getCondition(),
                        i.getSystemQty(), i.getActualQty(), i.getDiscrepancy()))
                .toList();
        return new StockOpnameResponse(o.getId(), o.getDocNo(), o.getLocation().getId(),
                o.getOpnameDate(), o.getStatus(), responseItems, o.getCreatedTz());
    }

    /** Kunci saldo/baris opname: unik per (produk, kondisi) dalam satu lokasi/opname. */
    private record BalanceKey(UUID productId, StockCondition condition) {
    }
}
