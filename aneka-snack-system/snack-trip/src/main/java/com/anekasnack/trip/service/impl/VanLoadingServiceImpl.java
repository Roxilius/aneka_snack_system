package com.anekasnack.trip.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.stock.client.PackingListAggregation;
import com.anekasnack.stock.client.PackingListAggregation.PackingLine;
import com.anekasnack.stock.client.PackingListAggregation.ProductCondition;
import com.anekasnack.stock.client.StockClient;
import com.anekasnack.stock.client.StockClient.MoveCommand;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.entity.TripVanLoading;
import com.anekasnack.trip.entity.TripVanLoadingItem;
import com.anekasnack.trip.model.CreateVanLoadingRequest;
import com.anekasnack.trip.model.VanLoadingResponse;
import com.anekasnack.trip.repository.TripVanLoadingItemRepository;
import com.anekasnack.trip.repository.TripVanLoadingRepository;
import com.anekasnack.trip.service.TripLookup;
import com.anekasnack.trip.service.VanLoadingService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Muat van (API_CONTRACT §6.1).
 *
 * <p>Dua hal yang mudah salah dan sengaja ditegakkan di sini:</p>
 * <ul>
 *   <li><b>Trip berubah ke {@code IN_PROGRESS} sebagai AKIBAT</b>, bukan lewat aksi
 *       terpisah (UC-O-16 Alt-A). Trip yang "berjalan" tanpa muatan tidak berarti apa-apa,
 *       jadi tidak ada tombol "Mulai trip" di mana pun.</li>
 *   <li><b>Packing list diagregasi</b> per (produk, kondisi) sebelum menjadi movement —
 *       2 kardus sanjai 100+78 adalah SATU perpindahan 178 pcs. Identitas kardus tidak
 *       dilacak stok.</li>
 * </ul>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class VanLoadingServiceImpl implements VanLoadingService {

    private final TripVanLoadingRepository loadingRepository;
    private final TripVanLoadingItemRepository itemRepository;
    private final TripLookup lookup;
    private final StockClient stockClient;

    @Override
    @Transactional
    public VanLoadingResponse create(UUID tripId, CreateVanLoadingRequest req, UUID actorId) {
        Trip trip = lookup.resolveTripForUpdate(tripId);
        if (trip.getStatus() == TripStatus.CLOSED) {
            throw new BusinessException(ErrorCode.TRIP_NOT_ACTIVE,
                    "Trip sudah ditutup; tidak bisa dimuat lagi");
        }
        // Hanya GOOD boleh dimuat (§6.1). Barang OBBF/rusak yang ikut naik van akan
        // terjual sebagai barang layak, dan itu keputusan yang tidak boleh diambil
        // diam-diam oleh petugas yang sedang mengetik packing list.
        req.items().stream()
                .filter(i -> i.condition() != StockCondition.GOOD)
                .findFirst()
                .ifPresent(bad -> {
                    throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                            "Muat van hanya menerima barang GOOD; baris produk "
                                    + bad.productId() + " berkondisi " + bad.condition());
                });
        lookup.resolveLocation(req.sourceLocationId(), "sourceLocationId",
                Set.of(StockLocationType.WAREHOUSE));
        lookup.ensureProductsExist(req.items().stream()
                .map(CreateVanLoadingRequest.Item::productId).collect(Collectors.toSet()));

        TripVanLoading loading = new TripVanLoading();
        loading.setTrip(trip);
        loading.setLoadedAt(req.loadedAt() != null ? req.loadedAt() : LocalDateTime.now());
        loading.setNotes(req.notes());
        loading.setCreatedByUserId(actorId);
        loading.setCreatedTz(req.createdTz());
        TripVanLoading savedLoading = loadingRepository.saveAndFlush(loading);

        List<TripVanLoadingItem> items = new ArrayList<>();
        for (CreateVanLoadingRequest.Item reqItem : req.items()) {
            TripVanLoadingItem item = new TripVanLoadingItem();
            item.setLoading(savedLoading);
            item.setPackageLabel(reqItem.packageLabel());
            item.setPackageType(reqItem.packageType());
            item.setProductId(reqItem.productId());
            item.setQty(reqItem.qty());
            item.setCondition(reqItem.condition());
            item.setWeightKg(reqItem.weightKg());
            items.add(item);
        }
        itemRepository.saveAll(items);

        // Stok kurang di gudang → 422 STOCK_INSUFFICIENT dilempar dari dalam moveAll,
        // dan seluruh dokumen ini ikut batal karena berbagi transaksi.
        stockClient.moveAll(toMovements(req, savedLoading, trip, actorId));

        // Inilah satu-satunya tempat trip berpindah ke IN_PROGRESS.
        if (trip.getStatus() == TripStatus.PLANNED) {
            trip.setStatus(TripStatus.IN_PROGRESS);
            trip.setActualStartAt(savedLoading.getLoadedAt());
            log.info("Trip {} menjadi IN_PROGRESS akibat muat van {}", tripId, savedLoading.getId());
        }
        log.info("Van loading {} trip {}: {} baris packing list", savedLoading.getId(), tripId,
                items.size());
        return toResponse(savedLoading, trip, req.sourceLocationId(), items);
    }

    @Override
    @Transactional(readOnly = true)
    public List<VanLoadingResponse> list(UUID tripId) {
        Trip trip = lookup.resolveTrip(tripId);
        List<TripVanLoading> loadings = loadingRepository.findByTripIdOrderByLoadedAtDesc(tripId);
        if (loadings.isEmpty()) {
            return List.of();
        }
        // Satu query untuk SELURUH item, bukan satu per dokumen: sebuah trip yang di-top-up
        // beberapa kali akan memicu N+1 persis pada layar yang paling sering dibuka gudang.
        Map<UUID, List<TripVanLoadingItem>> itemsPerLoading = itemRepository
                .findByLoadingIdIn(loadings.stream().map(TripVanLoading::getId).toList())
                .stream()
                .collect(Collectors.groupingBy(item -> item.getLoading().getId()));

        return loadings.stream()
                // `sourceLocationId` null DENGAN SENGAJA: gudang asal tidak pernah
                // disimpan di `trip.trip_van_loadings` — ia hanya hidup di movement yang
                // lahir dari dokumen ini. Menebaknya dari "gudang satu-satunya" akan
                // membuat riwayat diam-diam salah lokasi begitu gudang kedua dibuka;
                // mengarang nilai lebih buruk daripada mengaku tidak tahu.
                .map(loading -> toResponse(loading, trip, null,
                        itemsPerLoading.getOrDefault(loading.getId(), List.of())))
                .toList();
    }

    /** Packing list → movement TRANSFER agregat per (produk, kondisi). */
    private static List<MoveCommand> toMovements(CreateVanLoadingRequest req,
                                                 TripVanLoading loading, Trip trip, UUID actorId) {
        Map<ProductCondition, Integer> agregat = PackingListAggregation.aggregate(
                req.items().stream()
                        .map(i -> new PackingLine(i.productId(), i.condition(), i.qty()))
                        .toList());
        return agregat.entrySet().stream()
                .map(e -> new MoveCommand(e.getKey().productId(), req.sourceLocationId(),
                        trip.getVanLocationId(), e.getValue(), e.getKey().condition(),
                        StockMovementType.TRANSFER, StockMovementRef.VAN_LOADING,
                        loading.getId(), null, actorId,
                        "Muat van trip " + trip.getId(),
                        // Zona DIWARISI dari dokumen muat van, bukan dibaca dari server
                        // (yang selalu UTC): mutasi dan packing list yang melahirkannya
                        // harus tampil pada jam yang sama.
                        loading.getCreatedTz()))
                .toList();
    }

    private static VanLoadingResponse toResponse(TripVanLoading loading, Trip trip,
                                                 UUID sourceLocationId,
                                                 List<TripVanLoadingItem> items) {
        return new VanLoadingResponse(loading.getId(), trip.getId(), trip.getStatus(),
                sourceLocationId, trip.getVanLocationId(), loading.getLoadedAt(),
                loading.getNotes(),
                items.stream().map(i -> new VanLoadingResponse.Item(i.getId(),
                        i.getPackageLabel(), i.getPackageType(), i.getProductId(), i.getQty(),
                        i.getCondition(), i.getWeightKg())).toList(),
                loading.getCreatedTz());
    }
}
