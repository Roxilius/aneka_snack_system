package com.anekasnack.trip.service.impl;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.auth.client.UserClientResponse;
import com.anekasnack.common.event.NotificationEvent;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.trip.entity.CargoShipmentItem;
import com.anekasnack.trip.entity.TopupRequest;
import com.anekasnack.trip.entity.TopupRequestItem;
import com.anekasnack.trip.entity.TopupRequestStatus;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.model.CreateTopupRequest;
import com.anekasnack.trip.model.RejectTopupRequest;
import com.anekasnack.trip.model.TopupRequestResponse;
import com.anekasnack.trip.repository.CargoShipmentItemRepository;
import com.anekasnack.trip.repository.TopupRequestItemRepository;
import com.anekasnack.trip.repository.TopupRequestRepository;
import com.anekasnack.trip.service.TopupService;
import com.anekasnack.trip.service.TripLookup;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** Permintaan top-up sales → kotak masuk gudang (API_CONTRACT §6.3). */
@Slf4j
@Service
@RequiredArgsConstructor
public class TopupServiceImpl implements TopupService {

    /** Peran yang menangani kotak masuk top-up; dipakai sebagai sasaran notifikasi. */
    private static final String PERAN_GUDANG = "WAREHOUSE_STAFF";

    private final TopupRequestRepository requestRepository;
    private final TopupRequestItemRepository itemRepository;
    private final CargoShipmentItemRepository cargoItemRepository;
    private final TripLookup lookup;
    private final ProductClient productClient;
    private final UserClient userClient;
    private final ApplicationEventPublisher eventPublisher;

    @Override
    @Transactional
    public TopupRequestResponse create(CreateTopupRequest req, UUID actorId) {
        Trip trip = lookup.resolveTrip(req.tripId());
        lookup.ensureInProgress(trip);
        lookup.ensureProductsExist(req.items().stream()
                .map(CreateTopupRequest.Item::productId).collect(Collectors.toSet()));

        TopupRequest request = new TopupRequest();
        request.setTrip(trip);
        request.setRequestedByUserId(actorId);
        request.setDestination(req.destination());
        request.setNotes(req.notes());
        request.setStatus(TopupRequestStatus.PENDING);
        request.setCreatedTz(req.createdTz());
        TopupRequest saved = requestRepository.saveAndFlush(request);

        List<TopupRequestItem> items = new ArrayList<>();
        for (CreateTopupRequest.Item reqItem : req.items()) {
            TopupRequestItem item = new TopupRequestItem();
            item.setRequest(saved);
            item.setProductId(reqItem.productId());
            item.setQty(reqItem.qty());
            items.add(item);
        }
        itemRepository.saveAll(items);

        // EVENT, bukan panggilan langsung ke modul notifikasi: permintaan yang sudah
        // tersimpan tidak boleh dianulir hanya karena barisnya gagal ditulis di sana.
        // Pendengarnya belum ada (modul notification baru sampai entity) — event
        // terpancar tanpa penyimpan, dan kotak masuk gudang tetap terisi lewat
        // GET /topup-requests?status=PENDING.
        eventPublisher.publishEvent(NotificationEvent.toRole("TOPUP_PENDING", PERAN_GUDANG,
                "Permintaan top-up baru",
                "Sales meminta tambahan stok" + (req.destination() == null ? ""
                        : " ke " + req.destination()),
                "/warehouse/topup-requests",
                Map.of("topupRequestId", saved.getId().toString(),
                        "tripId", trip.getId().toString())));

        log.info("Permintaan top-up {} trip {}: {} baris", saved.getId(), trip.getId(),
                items.size());
        return toResponse(saved, items, Map.of(), userNames(List.of(saved)));
    }

    @Override
    @Transactional
    public TopupRequestResponse reject(UUID requestId, RejectTopupRequest req, UUID actorId) {
        TopupRequest request = requestRepository.findForUpdate(requestId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Permintaan top-up " + requestId + " tidak ditemukan"));
        // Hanya yang masih PENDING boleh ditolak. Menolak yang sudah dipenuhi berarti
        // menyangkal barang yang sudah berjalan di ekspedisi.
        if (request.getStatus() != TopupRequestStatus.PENDING) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Permintaan sudah diproses (status " + request.getStatus() + ")");
        }
        request.setStatus(TopupRequestStatus.REJECTED);
        request.setRejectReason(req.reason());

        List<TopupRequestItem> items = itemRepository.findByRequestIdIn(List.of(requestId));
        log.info("Permintaan top-up {} ditolak oleh {}", requestId, actorId);
        return toResponse(request, items, Map.of(), userNames(List.of(request)));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<TopupRequestResponse> list(UUID tripId, TopupRequestStatus status,
                                                   Pageable pageable) {
        Page<TopupRequest> page = requestRepository.search(tripId, status, pageable);
        List<UUID> ids = page.getContent().stream().map(TopupRequest::getId).toList();
        // Item, nama produk, nama pengaju, dan qty terkirim: masing-masing SEKALI untuk
        // seluruh halaman.
        Map<UUID, List<TopupRequestItem>> byRequest = ids.isEmpty() ? Map.of()
                : itemRepository.findByRequestIdIn(ids).stream()
                        .collect(Collectors.groupingBy(i -> i.getRequest().getId()));
        Map<UUID, String> productNames = productNames(byRequest.values().stream()
                .flatMap(List::stream).map(TopupRequestItem::getProductId)
                .collect(Collectors.toSet()));
        Map<UUID, String> userNames = userNames(page.getContent());
        Map<UUID, Map<UUID, Integer>> fulfilled = fulfilledQty(page.getContent());

        return PageResponses.from(page.map(r -> toResponse(r,
                byRequest.getOrDefault(r.getId(), List.of()),
                fulfilled.getOrDefault(r.getId(), Map.of()), userNames, productNames)));
    }

    /**
     * Berapa pcs per produk yang benar-benar terkirim untuk tiap permintaan.
     *
     * <p>Dibaca dari packing list cargo yang memenuhinya, bukan disimpan sebagai kolom di
     * baris permintaan: menyimpannya berarti dua tempat yang harus selalu cocok, dan
     * yang tidak cocok tidak akan pernah ketahuan karena keduanya tampak masuk akal
     * sendiri-sendiri.</p>
     */
    private Map<UUID, Map<UUID, Integer>> fulfilledQty(List<TopupRequest> requests) {
        List<UUID> shipmentIds = requests.stream()
                .filter(r -> r.getCargoShipment() != null)
                .map(r -> r.getCargoShipment().getId())
                .toList();
        if (shipmentIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, Map<UUID, Integer>> byShipment = cargoItemRepository
                .findByShipmentIdIn(shipmentIds).stream()
                .collect(Collectors.groupingBy(i -> i.getShipment().getId(),
                        Collectors.toMap(CargoShipmentItem::getProductId,
                                CargoShipmentItem::getQty, Integer::sum)));
        return requests.stream()
                .filter(r -> r.getCargoShipment() != null
                        && byShipment.containsKey(r.getCargoShipment().getId()))
                .collect(Collectors.toMap(TopupRequest::getId,
                        r -> byShipment.get(r.getCargoShipment().getId())));
    }

    private Map<UUID, String> productNames(Set<UUID> productIds) {
        if (productIds.isEmpty()) {
            return Map.of();
        }
        return productClient.getProducts(productIds).entrySet().stream()
                .collect(Collectors.toMap(Map.Entry::getKey, e -> e.getValue().name()));
    }

    private Map<UUID, String> userNames(List<TopupRequest> requests) {
        return userClient.getUsers(requests.stream().map(TopupRequest::getRequestedByUserId)
                        .collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(UserClientResponse::id, UserClientResponse::fullName,
                        (a, b) -> a));
    }

    private TopupRequestResponse toResponse(TopupRequest r, List<TopupRequestItem> items,
                                            Map<UUID, Integer> fulfilled,
                                            Map<UUID, String> userNames) {
        return toResponse(r, items, fulfilled, userNames,
                productNames(items.stream().map(TopupRequestItem::getProductId)
                        .collect(Collectors.toSet())));
    }

    private static TopupRequestResponse toResponse(TopupRequest r, List<TopupRequestItem> items,
                                                   Map<UUID, Integer> fulfilled,
                                                   Map<UUID, String> userNames,
                                                   Map<UUID, String> productNames) {
        return new TopupRequestResponse(r.getId(), r.getTrip().getId(),
                r.getRequestedByUserId(), userNames.get(r.getRequestedByUserId()),
                r.getDestination(), r.getNotes(), r.getStatus(), r.getRejectReason(),
                r.getCargoShipment() == null ? null : r.getCargoShipment().getId(),
                r.getCreatedAt(),
                items.stream().map(i -> new TopupRequestResponse.Item(i.getId(),
                        i.getProductId(), productNames.get(i.getProductId()), i.getQty(),
                        fulfilled.getOrDefault(i.getProductId(), 0))).toList(),
                r.getCreatedTz());
    }
}
