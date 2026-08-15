package com.anekasnack.trip.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.stock.client.PackingListAggregation;
import com.anekasnack.stock.client.PackingListAggregation.PackingLine;
import com.anekasnack.stock.client.PackingListAggregation.ProductCondition;
import com.anekasnack.stock.client.StockClient;
import com.anekasnack.stock.client.StockClient.MoveCommand;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.trip.entity.StockTitip;
import com.anekasnack.trip.entity.StockTitipItem;
import com.anekasnack.trip.entity.StockTitipStatus;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.model.CreateTitipRequest;
import com.anekasnack.trip.model.StockTitipResponse;
import com.anekasnack.trip.model.TitipPickupRequest;
import com.anekasnack.trip.model.TitipPickupResponse;
import com.anekasnack.trip.repository.StockTitipItemRepository;
import com.anekasnack.trip.repository.StockTitipRepository;
import com.anekasnack.trip.service.TitipService;
import com.anekasnack.trip.service.TripLookup;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Titip barang (API_CONTRACT §6.4).
 *
 * <p><b>Titip ≠ konsinyasi.</b> Barang yang dititipkan tidak dijual — ia diparkir karena
 * van atau cargo penuh, lalu diambil kembali. Konsinyasi punya jalurnya sendiri
 * ({@code quotations} berstatus {@code PENDING}) dan menyentuh uang; ini tidak.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TitipServiceImpl implements TitipService {

    private final StockTitipRepository titipRepository;
    private final StockTitipItemRepository itemRepository;
    private final TripLookup lookup;
    private final StockClient stockClient;
    private final ProductClient productClient;

    @Override
    @Transactional
    public StockTitipResponse create(CreateTitipRequest req, UUID actorId) {
        Trip trip = lookup.resolveTrip(req.tripId());
        lookup.ensureInProgress(trip);
        // Asal boleh van (umum) atau cargo transit (sisa yang tak muat saat pengambilan).
        lookup.resolveLocation(req.sourceLocationId(), "sourceLocationId",
                Set.of(StockLocationType.VAN, StockLocationType.CARGO_IN_TRANSIT));
        lookup.ensureProductsExist(req.items().stream()
                .map(CreateTitipRequest.Item::productId).collect(Collectors.toSet()));

        // Lokasi titip lahir bersama dokumennya — tempat seperti ini tidak pernah
        // didaftarkan lebih dulu. Temukan-dulu-baru-buat supaya menitip dua kali di
        // tempat yang sama tidak membelah saldonya jadi dua lokasi.
        UUID titipLocationId = stockClient.findOrCreateTitipLocation(
                req.titipPlace().name(), req.titipPlace().type());

        StockTitip titip = new StockTitip();
        titip.setTrip(trip);
        titip.setSourceLocationId(req.sourceLocationId());
        titip.setTitipLocationId(titipLocationId);
        titip.setCreatedByUserId(actorId);
        titip.setTitipedAt(req.titipedAt() != null ? req.titipedAt() : LocalDateTime.now());
        titip.setNotes(req.notes());
        titip.setStatus(StockTitipStatus.OPEN);
        titip.setCreatedTz(req.createdTz());
        StockTitip saved = titipRepository.saveAndFlush(titip);

        List<StockTitipItem> items = new ArrayList<>();
        for (CreateTitipRequest.Item reqItem : req.items()) {
            StockTitipItem item = new StockTitipItem();
            item.setTitip(saved);
            item.setPackageLabel(reqItem.packageLabel());
            item.setPackageType(reqItem.packageType());
            item.setProductId(reqItem.productId());
            item.setCondition(reqItem.condition());
            item.setQty(reqItem.qty());
            item.setPickedQty(0);
            item.setWeightKg(reqItem.weightKg());
            items.add(item);
        }
        itemRepository.saveAll(items);

        Map<ProductCondition, Integer> agregat = PackingListAggregation.aggregate(
                req.items().stream()
                        .map(i -> new PackingLine(i.productId(), i.condition(), i.qty()))
                        .toList());
        stockClient.moveAll(agregat.entrySet().stream()
                .map(e -> new MoveCommand(e.getKey().productId(), req.sourceLocationId(),
                        titipLocationId, e.getValue(), e.getKey().condition(),
                        StockMovementType.TRANSFER, StockMovementRef.CARGO_TITIP,
                        saved.getId(), null, actorId,
                        "Titip di " + req.titipPlace().name(), saved.getCreatedTz()))
                .toList());

        log.info("Titip {} trip {} di '{}': {} baris", saved.getId(), trip.getId(),
                req.titipPlace().name(), items.size());
        return toResponse(saved, req.titipPlace().name(), items, productNames(items));
    }

    @Override
    @Transactional
    public TitipPickupResponse pickup(TitipPickupRequest req, UUID actorId) {
        // Kunci dokumen: dua pengambilan bersamaan sama-sama membaca sisa yang sama,
        // lolos guard, lalu van menerima lebih banyak daripada yang pernah dititipkan.
        StockTitip titip = titipRepository.findForUpdate(req.titipId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Titip " + req.titipId() + " tidak ditemukan"));
        if (titip.getStatus() == StockTitipStatus.PICKED_UP) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Seluruh barang titipan ini sudah diambil");
        }
        // Trip pengambilan TIDAK harus trip yang menitipkan, dan tripnya boleh sudah
        // ditutup: titipan bertahan lintas-trip (UC-O-17 Alt-A). Yang penting ada van
        // tujuan, dan itu diambil dari trip pemilik dokumennya.
        Trip trip = titip.getTrip();

        Map<UUID, StockTitipItem> byId = itemRepository.findByTitipId(titip.getId()).stream()
                .collect(Collectors.toMap(StockTitipItem::getId, i -> i));

        List<MoveCommand> movements = new ArrayList<>();
        Map<UUID, StockTitipItem> diambil = new HashMap<>();
        for (TitipPickupRequest.Item pick : req.items()) {
            StockTitipItem item = byId.get(pick.titipItemId());
            if (item == null) {
                throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Baris titip " + pick.titipItemId() + " bukan milik dokumen ini");
            }
            int sisa = item.getQty() - item.getPickedQty();
            if (pick.qty() > sisa) {
                throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Baris titip " + item.getId() + " hanya menyisakan " + sisa
                                + " pcs, diminta " + pick.qty());
            }
            item.setPickedQty(item.getPickedQty() + pick.qty());
            diambil.put(item.getId(), item);
            movements.add(new MoveCommand(item.getProductId(), titip.getTitipLocationId(),
                    trip.getVanLocationId(), pick.qty(), item.getCondition(),
                    StockMovementType.TRANSFER, StockMovementRef.CARGO_TITIP, titip.getId(),
                    null, actorId, "Ambil titipan", req.createdTz()));
        }
        stockClient.moveAll(movements);

        // PICKED_UP hanya bila SELURUH baris habis — sisa satu pcs pun membuat dokumen
        // ini tetap OPEN dan tetap terlihat di daftar titipan terbuka.
        boolean habis = byId.values().stream()
                .allMatch(i -> i.getPickedQty() >= i.getQty());
        if (habis) {
            titip.setStatus(StockTitipStatus.PICKED_UP);
        }

        /**
         * Tempat titip yang sudah kosong ditutup, supaya ia tidak menumpuk selamanya di
         * setiap dropdown lokasi. Dipanggil TANPA syarat `habis`: satu lokasi bisa
         * menampung beberapa dokumen titip (nama yang sama dipakai ulang, termasuk oleh
         * trip lain), jadi yang menentukan adalah saldo LOKASI — dan stok itu bisa saja
         * baru benar-benar habis lewat pengambilan dokumen lain. Keputusannya sendiri
         * milik modul stok, yang memiliki saldonya.
         */
        stockClient.deactivateTitipLocationIfEmpty(titip.getTitipLocationId());

        LocalDateTime pickedAt = req.pickedAt() != null ? req.pickedAt() : LocalDateTime.now();
        log.info("Titip {} diambil {} baris; status {}", titip.getId(), req.items().size(),
                titip.getStatus());
        return new TitipPickupResponse(titip.getId(), titip.getStatus(),
                trip.getVanLocationId(), pickedAt, req.notes(),
                diambil.values().stream().map(i -> new TitipPickupResponse.Item(i.getId(),
                        i.getProductId(), i.getQty(), i.getPickedQty(),
                        i.getQty() - i.getPickedQty())).toList(),
                req.createdTz());
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<StockTitipResponse> list(UUID tripId, StockTitipStatus status,
                                                 Pageable pageable) {
        Page<StockTitip> page = titipRepository.search(tripId, status, pageable);
        List<UUID> ids = page.getContent().stream().map(StockTitip::getId).toList();
        Map<UUID, List<StockTitipItem>> byTitip = ids.isEmpty() ? Map.of()
                : itemRepository.findByTitipIdIn(ids).stream()
                        .collect(Collectors.groupingBy(i -> i.getTitip().getId()));
        Map<UUID, String> productNames = productNames(byTitip.values().stream()
                .flatMap(List::stream).toList());
        // Nama tempat titip = nama lokasinya. Diambil per baris lewat getLocation, yang
        // pada daftar sepanjang satu halaman masih murah; bila kelak jadi masalah,
        // yang ditambahkan adalah versi batch di StockClient, bukan kolom denormalisasi.
        return PageResponses.from(page.map(t -> toResponse(t,
                stockClient.getLocation(t.getTitipLocationId())
                        .map(l -> l.name()).orElse(null),
                byTitip.getOrDefault(t.getId(), List.of()), productNames)));
    }

    private Map<UUID, String> productNames(List<StockTitipItem> items) {
        Set<UUID> ids = items.stream().map(StockTitipItem::getProductId)
                .collect(Collectors.toSet());
        if (ids.isEmpty()) {
            return Map.of();
        }
        return productClient.getProducts(ids).entrySet().stream()
                .collect(Collectors.toMap(Map.Entry::getKey, e -> e.getValue().name()));
    }

    private static StockTitipResponse toResponse(StockTitip t, String placeName,
                                                 List<StockTitipItem> items,
                                                 Map<UUID, String> productNames) {
        return new StockTitipResponse(t.getId(), t.getTrip().getId(), t.getSourceLocationId(),
                t.getTitipLocationId(), placeName, t.getTitipedAt(), t.getNotes(), t.getStatus(),
                items.stream().map(i -> new StockTitipResponse.Item(i.getId(),
                        i.getPackageLabel(), i.getPackageType(), i.getProductId(),
                        productNames.get(i.getProductId()), i.getCondition(), i.getQty(),
                        i.getPickedQty(), i.getWeightKg())).toList(),
                t.getCreatedTz());
    }
}
