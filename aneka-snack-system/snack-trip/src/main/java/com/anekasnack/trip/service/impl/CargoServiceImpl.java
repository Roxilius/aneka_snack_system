package com.anekasnack.trip.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.stock.client.PackingListAggregation;
import com.anekasnack.stock.client.PackingListAggregation.PackingLine;
import com.anekasnack.stock.client.PackingListAggregation.ProductCondition;
import com.anekasnack.stock.client.StockClient;
import com.anekasnack.stock.client.StockClient.MoveCommand;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.trip.entity.CargoPickup;
import com.anekasnack.trip.entity.CargoShipment;
import com.anekasnack.trip.entity.CargoShipmentItem;
import com.anekasnack.trip.entity.CargoShipmentStatus;
import com.anekasnack.trip.entity.TopupRequest;
import com.anekasnack.trip.entity.TopupRequestItem;
import com.anekasnack.trip.entity.TopupRequestStatus;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.model.CargoPickupRequest;
import com.anekasnack.trip.model.CargoPickupResponse;
import com.anekasnack.trip.model.CargoShipmentResponse;
import com.anekasnack.trip.model.CreateCargoShipmentRequest;
import com.anekasnack.trip.repository.CargoPickupRepository;
import com.anekasnack.trip.repository.CargoShipmentItemRepository;
import com.anekasnack.trip.repository.CargoShipmentRepository;
import com.anekasnack.trip.repository.TopupRequestItemRepository;
import com.anekasnack.trip.repository.TopupRequestRepository;
import com.anekasnack.trip.service.CargoService;
import com.anekasnack.trip.service.TripLookup;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** Cargo: kirim dari gudang, ambil di loket (API_CONTRACT §6.2). */
@Slf4j
@Service
@RequiredArgsConstructor
public class CargoServiceImpl implements CargoService {

    private final CargoShipmentRepository shipmentRepository;
    private final CargoShipmentItemRepository shipmentItemRepository;
    private final CargoPickupRepository pickupRepository;
    private final TopupRequestRepository topupRepository;
    private final TopupRequestItemRepository topupItemRepository;
    private final TripLookup lookup;
    private final StockClient stockClient;
    private final DocumentNumberClient documentNumberClient;

    @Override
    @Transactional
    public CargoShipmentResponse createShipment(CreateCargoShipmentRequest req, UUID actorId) {
        Trip trip = lookup.resolveTrip(req.tripId());
        lookup.ensureInProgress(trip);
        lookup.resolveLocation(req.sourceLocationId(), "sourceLocationId",
                Set.of(StockLocationType.WAREHOUSE));
        lookup.ensureProductsExist(req.items().stream()
                .map(CreateCargoShipmentRequest.Item::productId).collect(Collectors.toSet()));

        CargoShipment shipment = new CargoShipment();
        shipment.setDocNo(documentNumberClient.next("CG"));   // di dalam transaksi (§8.5)
        shipment.setTrip(trip);
        shipment.setExpedition(req.expedition());
        shipment.setTrackingNo(req.trackingNo());
        shipment.setDestinationCity(req.destinationCity());
        shipment.setDestinationLoket(req.destinationLoket());
        shipment.setShippedAt(req.shippedAt() != null ? req.shippedAt() : LocalDateTime.now());
        shipment.setEstimatedArrivalAt(req.estimatedArrivalAt());
        shipment.setTotalWeightKg(req.totalWeightKg());
        shipment.setStatus(CargoShipmentStatus.IN_TRANSIT);
        shipment.setNotes(req.notes());
        shipment.setCreatedByUserId(actorId);
        shipment.setCreatedTz(req.createdTz());
        CargoShipment saved = shipmentRepository.saveAndFlush(shipment);

        List<CargoShipmentItem> items = new ArrayList<>();
        for (CreateCargoShipmentRequest.Item reqItem : req.items()) {
            CargoShipmentItem item = new CargoShipmentItem();
            item.setShipment(saved);
            item.setPackageLabel(reqItem.packageLabel());
            item.setPackageType(reqItem.packageType());
            item.setProductId(reqItem.productId());
            item.setQty(reqItem.qty());
            item.setCondition(reqItem.condition());
            item.setWeightKg(reqItem.weightKg());
            items.add(item);
        }
        shipmentItemRepository.saveAll(items);

        // Lokasi transit adalah lokasi stok bertipe CARGO_IN_TRANSIT — barang yang sudah
        // keluar gudang tapi belum sampai ke van harus tetap punya tempat di ledger,
        // kalau tidak ia lenyap dari pembukuan selama berhari-hari di perjalanan.
        UUID transitLocationId = transitLocation();
        stockClient.moveAll(toShipmentMovements(req, saved, transitLocationId, actorId));

        UUID topupId = req.topupRequestId() == null ? null
                : fulfillTopup(req.topupRequestId(), saved, req.items());

        log.info("Cargo {} trip {} dikirim via {} ({} baris){}", saved.getDocNo(), trip.getId(),
                req.expedition(), items.size(),
                topupId == null ? "" : " memenuhi top-up " + topupId);
        return toResponse(saved, topupId, items);
    }

    @Override
    @Transactional
    public CargoPickupResponse pickup(UUID shipmentId, CargoPickupRequest req, UUID actorId) {
        CargoShipment shipment = shipmentRepository.findForUpdate(shipmentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Cargo shipment " + shipmentId + " tidak ditemukan"));
        // Hanya IN_TRANSIT yang bisa diambil. Tidak ada status ARRIVED di antaranya
        // (dibuang 19 Jul 2026): gudang tak punya cara tahu kapan barang tiba, jadi
        // status itu akan selalu diisi tebakan.
        if (shipment.getStatus() != CargoShipmentStatus.IN_TRANSIT) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Cargo berstatus " + shipment.getStatus() + "; hanya IN_TRANSIT yang bisa diambil");
        }
        Trip trip = shipment.getTrip();
        lookup.ensureInProgress(trip);
        lookup.ensureProductsExist(req.receivedItems().stream()
                .map(CargoPickupRequest.ReceivedItem::productId).collect(Collectors.toSet()));

        CargoPickup pickup = new CargoPickup();
        pickup.setShipment(shipment);
        pickup.setPickedAt(req.pickedAt() != null ? req.pickedAt() : LocalDateTime.now());
        pickup.setNotes(req.notes());
        pickup.setCreatedByUserId(actorId);
        pickup.setCreatedTz(req.createdTz());
        CargoPickup savedPickup = pickupRepository.saveAndFlush(pickup);

        UUID transitLocationId = transitLocation();
        Map<ProductCondition, Integer> agregat = PackingListAggregation.aggregate(
                req.receivedItems().stream()
                        .map(i -> new PackingLine(i.productId(), i.condition(), i.qty()))
                        .toList());
        stockClient.moveAll(agregat.entrySet().stream()
                .map(e -> new MoveCommand(e.getKey().productId(), transitLocationId,
                        trip.getVanLocationId(), e.getValue(), e.getKey().condition(),
                        StockMovementType.TRANSFER, StockMovementRef.CARGO_PICKUP,
                        savedPickup.getId(), shipment.getDocNo(), actorId,
                        "Ambil cargo " + shipment.getDocNo(),
                        // Zona diwarisi dari PENGAMBILAN, bukan dari pengiriman: sales
                        // berdiri di loket kota tujuan, yang bisa berbeda zona dari gudang.
                        savedPickup.getCreatedTz()))
                .toList());

        shipment.setStatus(CargoShipmentStatus.PICKED_UP);
        log.info("Cargo {} diambil; {} baris masuk van {}", shipment.getDocNo(),
                req.receivedItems().size(), trip.getVanLocationId());

        return new CargoPickupResponse(savedPickup.getId(), shipment.getId(),
                shipment.getStatus(), trip.getVanLocationId(), savedPickup.getPickedAt(),
                savedPickup.getNotes(),
                req.receivedItems().stream().map(i -> new CargoPickupResponse.Item(
                        i.productId(), i.qty(), i.condition())).toList(),
                savedPickup.getCreatedTz());
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CargoShipmentResponse> list(UUID tripId, CargoShipmentStatus status,
                                                    Pageable pageable) {
        Page<CargoShipment> page = shipmentRepository.search(tripId, status, pageable);
        List<UUID> ids = page.getContent().stream().map(CargoShipment::getId).toList();
        // Item sehalaman diambil SEKALI via IN (anti N+1).
        Map<UUID, List<CargoShipmentItem>> byShipment = ids.isEmpty() ? Map.of()
                : shipmentItemRepository.findByShipmentIdIn(ids).stream()
                        .collect(Collectors.groupingBy(i -> i.getShipment().getId()));
        Map<UUID, UUID> topupByShipment = ids.isEmpty() ? Map.of() : topupIdsByShipment(ids);

        return PageResponses.from(page.map(s -> toResponse(s, topupByShipment.get(s.getId()),
                byShipment.getOrDefault(s.getId(), List.of()))));
    }

    /**
     * Tandai permintaan top-up sebagai terpenuhi penuh atau sebagian.
     *
     * <p>Dibandingkan per PRODUK, bukan per total pcs: mengirim 200 keripik untuk
     * permintaan 100 keripik + 100 sanjai menghasilkan total yang sama persis, tetapi
     * sales tetap tidak menerima sanjai yang dimintanya. "Penuh" berarti setiap produk
     * yang diminta terkirim setidaknya sebanyak yang diminta.</p>
     */
    private UUID fulfillTopup(UUID topupRequestId, CargoShipment shipment,
                              List<CreateCargoShipmentRequest.Item> shipped) {
        TopupRequest topup = topupRepository.findForUpdate(topupRequestId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Permintaan top-up " + topupRequestId + " tidak ditemukan"));
        if (topup.getStatus() == TopupRequestStatus.REJECTED) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Permintaan top-up sudah ditolak; buat cargo tanpa menyebutnya "
                            + "bila barang tetap perlu dikirim");
        }
        if (!topup.getTrip().getId().equals(shipment.getTrip().getId())) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Permintaan top-up milik trip lain");
        }
        Map<UUID, Integer> diminta = topupItemRepository.findByRequestIdIn(List.of(topupRequestId))
                .stream().collect(Collectors.toMap(TopupRequestItem::getProductId,
                        TopupRequestItem::getQty, Integer::sum));
        Map<UUID, Integer> dikirim = shipped.stream().collect(Collectors.toMap(
                CreateCargoShipmentRequest.Item::productId,
                CreateCargoShipmentRequest.Item::qty, Integer::sum));

        boolean penuh = diminta.entrySet().stream()
                .allMatch(e -> dikirim.getOrDefault(e.getKey(), 0) >= e.getValue());
        topup.setStatus(penuh ? TopupRequestStatus.FULFILLED
                : TopupRequestStatus.PARTIALLY_FULFILLED);
        topup.setCargoShipment(shipment);
        return topup.getId();
    }

    private Map<UUID, UUID> topupIdsByShipment(List<UUID> shipmentIds) {
        return topupRepository.findByCargoShipmentIdIn(shipmentIds).stream()
                .collect(Collectors.toMap(t -> t.getCargoShipment().getId(), TopupRequest::getId,
                        (a, b) -> a));
    }

    /**
     * Lokasi transit cargo. Ada TEPAT SATU di sistem ini — barang dalam perjalanan tidak
     * dibedakan per ekspedisi, sebab yang perlu dijawab pembukuan hanyalah "sudah keluar
     * gudang, belum sampai van".
     */
    private UUID transitLocation() {
        return stockClient.findTransitLocation()
                .orElseThrow(() -> new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Lokasi stok bertipe CARGO_IN_TRANSIT belum ada; buat lebih dulu "
                                + "sebelum mengirim cargo"));
    }

    private static List<MoveCommand> toShipmentMovements(CreateCargoShipmentRequest req,
                                                         CargoShipment shipment,
                                                         UUID transitLocationId, UUID actorId) {
        Map<ProductCondition, Integer> agregat = PackingListAggregation.aggregate(
                req.items().stream()
                        .map(i -> new PackingLine(i.productId(), i.condition(), i.qty()))
                        .toList());
        return agregat.entrySet().stream()
                .map(e -> new MoveCommand(e.getKey().productId(), req.sourceLocationId(),
                        transitLocationId, e.getValue(), e.getKey().condition(),
                        StockMovementType.TRANSFER, StockMovementRef.CARGO_SHIPMENT,
                        shipment.getId(), shipment.getDocNo(), actorId,
                        "Kirim cargo " + shipment.getDocNo(), shipment.getCreatedTz()))
                .toList();
    }

    private static CargoShipmentResponse toResponse(CargoShipment s, UUID topupRequestId,
                                                    List<CargoShipmentItem> items) {
        return new CargoShipmentResponse(s.getId(), s.getDocNo(), s.getTrip().getId(),
                topupRequestId, s.getExpedition(), s.getTrackingNo(), s.getDestinationCity(),
                s.getDestinationLoket(), s.getShippedAt(), s.getEstimatedArrivalAt(),
                s.getTotalWeightKg(), s.getStatus(), s.getNotes(),
                items.stream().map(i -> new CargoShipmentResponse.Item(i.getId(),
                        i.getPackageLabel(), i.getPackageType(), i.getProductId(), i.getQty(),
                        i.getCondition(), i.getWeightKg())).toList(),
                s.getCreatedTz());
    }
}
