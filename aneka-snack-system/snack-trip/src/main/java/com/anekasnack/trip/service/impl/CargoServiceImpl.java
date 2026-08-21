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
import com.anekasnack.trip.entity.CargoPickupItem;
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
import com.anekasnack.trip.repository.CargoPickupItemRepository;
import com.anekasnack.trip.repository.CargoPickupRepository;
import com.anekasnack.trip.repository.CargoShipmentItemRepository;
import com.anekasnack.trip.repository.CargoShipmentRepository;
import com.anekasnack.trip.repository.TopupRequestItemRepository;
import com.anekasnack.trip.repository.TopupRequestRepository;
import com.anekasnack.trip.service.CargoService;
import com.anekasnack.trip.service.TripLookup;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashSet;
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
    private final CargoPickupItemRepository pickupItemRepository;
    private final TopupRequestRepository topupRepository;
    private final TopupRequestItemRepository topupItemRepository;
    private final TripLookup lookup;
    private final StockClient stockClient;
    private final DocumentNumberClient documentNumberClient;
    private final EntityManager entityManager;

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
        // Kiriman yang baru lahir belum punya pengambilan — ketiga field terima null.
        return toResponse(saved, topupId, items, null, List.of());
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

        // Surat jalan DIBACA — sesuatu yang jalur ini tidak pernah lakukan sebelumnya.
        // Tanpa lawannya, jumlah terima hanyalah angka yang tak bisa dibandingkan dengan
        // apa pun, dan selisih kirim-vs-terima tidak tersimpan di mana pun dalam sistem.
        Map<ProductCondition, Integer> dikirim = PackingListAggregation.aggregate(
                shipmentItemRepository.findByShipmentIdIn(List.of(shipmentId)).stream()
                        .map(i -> new PackingLine(i.getProductId(), i.getCondition(), i.getQty()))
                        .toList());
        Map<ProductCondition, Integer> diterima = PackingListAggregation.aggregate(
                req.receivedItems().stream()
                        .map(i -> new PackingLine(i.productId(), i.condition(), i.qty()))
                        .toList());
        // Gabungan kunci (produk, kondisi) dari KEDUA sisi, surat jalan lebih dulu: baris
        // yang dikirim tapi tidak diterima sama sekali tetap lahir sebagai qty 0, dan
        // produk yang tak pernah dikirim menyusul di belakangnya sebagai shippedQty 0.
        Collection<ProductCondition> kunci = new LinkedHashSet<>(dikirim.keySet());
        kunci.addAll(diterima.keySet());

        List<CargoPickupItem> pickupItems = kunci.stream()
                .map(k -> pickupItem(savedPickup, k, diterima.getOrDefault(k, 0),
                        dikirim.getOrDefault(k, 0)))
                .toList();
        // Flush agar DB menghitung kolom generated `variance`, lalu refresh untuk
        // membacanya kembali (pola yang sama dengan opname): angka selisih punya SATU
        // sumber, dan yang menghitungnya adalah database.
        pickupItemRepository.saveAllAndFlush(pickupItems);
        pickupItems.forEach(entityManager::refresh);

        UUID transitLocationId = transitLocation();
        stockClient.moveAll(toPickupMovements(kunci, dikirim, diterima, shipment, savedPickup,
                transitLocationId, trip.getVanLocationId(), actorId));

        shipment.setStatus(CargoShipmentStatus.PICKED_UP);
        long berselisih = pickupItems.stream().filter(i -> i.getVariance() != 0).count();
        log.info("Cargo {} diambil; {} baris masuk van {}", shipment.getDocNo(),
                pickupItems.size(), trip.getVanLocationId());
        if (berselisih > 0) {
            // Bukan penolakan: kurang maupun lebih sama-sama diterima (sumbernya human
            // error gudang, dan sales tidak boleh terhalang mencatat apa yang benar-benar
            // diterimanya). Yang dituntut hanyalah selisihnya TERLIHAT.
            log.warn("Cargo {} diterima dengan selisih pada {} dari {} baris", shipment.getDocNo(),
                    berselisih, pickupItems.size());
        }

        return new CargoPickupResponse(savedPickup.getId(), shipment.getId(),
                shipment.getStatus(), trip.getVanLocationId(), savedPickup.getPickedAt(),
                savedPickup.getNotes(),
                pickupItems.stream().map(i -> new CargoPickupResponse.Item(
                        i.getProductId(), i.getQty(), i.getCondition(), i.getShippedQty(),
                        i.getVariance())).toList(),
                savedPickup.getCreatedTz());
    }

    private static CargoPickupItem pickupItem(CargoPickup pickup, ProductCondition key,
                                              int receivedQty, int shippedQty) {
        CargoPickupItem item = new CargoPickupItem();
        item.setPickup(pickup);
        item.setProductId(key.productId());
        item.setCondition(key.condition());
        item.setQty(receivedQty);
        item.setShippedQty(shippedQty);
        return item;
    }

    /**
     * Pergerakan stok sebuah pengambilan — paling banyak DUA per (produk, kondisi).
     *
     * <p><b>Kenapa dipecah, bukan satu {@code TRANSFER} sebesar yang diterima.</b> Lokasi
     * transit hanya SATU untuk seluruh sistem ({@link #transitLocation()}) dan saldonya
     * menumpuk lintas-kiriman tanpa sekat per pengiriman. Memindahkan lebih banyak
     * daripada yang dikirim karena itu memakan jatah kiriman lain yang masih di jalan —
     * dan bila tak ada kiriman lain, gerakannya gagal {@code STOCK_INSUFFICIENT} sehingga
     * sales tidak bisa mencatat apa yang benar-benar diterimanya.</p>
     *
     * <ul>
     *   <li>{@code TRANSFER} transit → van sebesar {@code min(kirim, terima)} — bagian
     *       yang punya asal di pembukuan. Dilewati bila nol.</li>
     *   <li>Selisihnya {@code ADJUSTMENT} ber-{@code refType} {@code CARGO_PICKUP}: fisik
     *       LEBIH → penyesuaian masuk ke van; fisik KURANG → penyesuaian keluar dari
     *       transit, diposting saat pickup juga. Lokasi transit tidak boleh menyimpan
     *       angka yang barangnya tidak ada — barang hantu yang dibiarkan akan menjegal
     *       kiriman berikutnya lewat saldo yang sama.</li>
     * </ul>
     *
     * <p>Bentuk {@code ADJUSTMENT} bersisi-satu ini bukan hal baru: ia persis yang dipakai
     * koreksi opname di modul stok, dan selisihnya muncul sebagai baris {@code ADJUSTMENT}
     * di riwayat mutasi — tempat yang memang dibaca gudang saat opname.</p>
     */
    private static List<MoveCommand> toPickupMovements(Collection<ProductCondition> kunci,
                                                       Map<ProductCondition, Integer> dikirim,
                                                       Map<ProductCondition, Integer> diterima,
                                                       CargoShipment shipment, CargoPickup pickup,
                                                       UUID transitLocationId, UUID vanLocationId,
                                                       UUID actorId) {
        List<MoveCommand> commands = new ArrayList<>();
        for (ProductCondition k : kunci) {
            int kirim = dikirim.getOrDefault(k, 0);
            int terima = diterima.getOrDefault(k, 0);
            int berasal = Math.min(kirim, terima);
            if (berasal > 0) {
                commands.add(new MoveCommand(k.productId(), transitLocationId, vanLocationId,
                        berasal, k.condition(), StockMovementType.TRANSFER,
                        StockMovementRef.CARGO_PICKUP, pickup.getId(), shipment.getDocNo(),
                        actorId, "Ambil cargo " + shipment.getDocNo(),
                        // Zona diwarisi dari PENGAMBILAN, bukan dari pengiriman: sales
                        // berdiri di loket kota tujuan, yang bisa berbeda zona dari gudang.
                        pickup.getCreatedTz()));
            }
            int selisih = terima - kirim;
            if (selisih == 0) {
                continue;
            }
            boolean lebih = selisih > 0;
            commands.add(new MoveCommand(k.productId(),
                    lebih ? null : transitLocationId, lebih ? vanLocationId : null,
                    Math.abs(selisih), k.condition(), StockMovementType.ADJUSTMENT,
                    StockMovementRef.CARGO_PICKUP, pickup.getId(), shipment.getDocNo(), actorId,
                    (lebih ? "Lebih terima cargo " : "Kurang terima cargo ") + shipment.getDocNo()
                            + " (" + Math.abs(selisih) + " pcs)",
                    pickup.getCreatedTz()));
        }
        return commands;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CargoShipmentResponse> list(UUID tripId, CargoShipmentStatus status,
                                                    UUID restrictToSalesUserId, Pageable pageable) {
        // `restrictToSalesUserId` masuk sebagai penyaring, BUKAN sebagai pemeriksaan
        // sesudah hasilnya terkumpul: menyaring di Java akan mengembalikan halaman yang
        // isinya lebih sedikit daripada `size` sambil tetap melaporkan total seluruh data,
        // dan pager-nya menjanjikan halaman yang isinya kosong.
        Page<CargoShipment> page =
                shipmentRepository.search(tripId, restrictToSalesUserId, status, pageable);
        List<UUID> ids = page.getContent().stream().map(CargoShipment::getId).toList();
        // Item sehalaman diambil SEKALI via IN (anti N+1).
        Map<UUID, List<CargoShipmentItem>> byShipment = ids.isEmpty() ? Map.of()
                : shipmentItemRepository.findByShipmentIdIn(ids).stream()
                        .collect(Collectors.groupingBy(i -> i.getShipment().getId()));
        Map<UUID, UUID> topupByShipment = ids.isEmpty() ? Map.of() : topupIdsByShipment(ids);
        // Pengambilan + baris terimanya juga lewat DUA query batch atas id sehalaman,
        // bukan satu query per kartu: daftar cargo dibuka dengan 20 baris sekaligus.
        Map<UUID, CargoPickup> pickupByShipment = ids.isEmpty() ? Map.of()
                : pickupRepository.findByShipmentIdIn(ids).stream()
                        .collect(Collectors.toMap(p -> p.getShipment().getId(), p -> p,
                                (a, b) -> a));
        Map<UUID, List<CargoPickupItem>> receivedByPickup = pickupByShipment.isEmpty() ? Map.of()
                : pickupItemRepository.findByPickupIdIn(pickupByShipment.values().stream()
                        .map(CargoPickup::getId).toList()).stream()
                        .collect(Collectors.groupingBy(i -> i.getPickup().getId()));

        return PageResponses.from(page.map(s -> {
            CargoPickup pickup = pickupByShipment.get(s.getId());
            return toResponse(s, topupByShipment.get(s.getId()),
                    byShipment.getOrDefault(s.getId(), List.of()), pickup,
                    pickup == null ? List.of()
                            : receivedByPickup.getOrDefault(pickup.getId(), List.of()));
        }));
    }

    /**
     * Satu kiriman — sumber halaman rincian di web gudang.
     *
     * <p>Empat query yang sama dengan {@link #list}, hanya atas SATU id, dan hasilnya
     * dirakit oleh {@link #toResponse} yang sama pula. Perakitan kedua yang ditulis
     * tangan di sini akan menyimpang diam-diam pada penambahan field berikutnya, dan
     * yang paling mungkin menyimpang justru {@code receivedItems} berikut selisihnya —
     * satu-satunya alasan halaman rincian ini dibuka.</p>
     *
     * <p>Tanpa penguncian: ini jalur BACA, dan {@code findForUpdate} milik
     * {@link #pickup} ada untuk melindungi perpindahan stok, bukan pembacaan.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public CargoShipmentResponse get(UUID shipmentId, UUID restrictToSalesUserId) {
        CargoShipment shipment = shipmentRepository.findById(shipmentId)
                .filter(c -> restrictToSalesUserId == null
                        || restrictToSalesUserId.equals(c.getTrip().getSalesUserId()))
                // Kiriman milik sales lain jatuh ke pesan yang SAMA PERSIS dengan id yang
                // memang tak ada. Membedakannya — 403, atau kalimat lain — menjawab
                // "kiriman ini ada" kepada orang yang tak berhak mengetahuinya, dan itu
                // sudah cukup untuk memetakan isi gudang dengan menebak id.
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Cargo shipment " + shipmentId + " tidak ditemukan"));
        List<UUID> ids = List.of(shipmentId);
        CargoPickup pickup = pickupRepository.findByShipmentIdIn(ids).stream()
                .findFirst().orElse(null);
        return toResponse(shipment, topupIdsByShipment(ids).get(shipmentId),
                shipmentItemRepository.findByShipmentIdIn(ids), pickup,
                pickup == null ? List.of()
                        : pickupItemRepository.findByPickupIdIn(List.of(pickup.getId())));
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

    /**
     * @param pickup   pengambilannya bila sudah ada; null selama kiriman masih di jalan.
     * @param received baris jumlah terima. KOSONG diterjemahkan menjadi {@code null} di
     *                 respons, bukan array kosong: kiriman yang diambil sebelum tabel
     *                 {@code cargo_pickup_items} ada memang tidak punya angkanya, dan
     *                 array kosong akan terbaca "diambil, tidak menerima apa pun".
     */
    private static CargoShipmentResponse toResponse(CargoShipment s, UUID topupRequestId,
                                                    List<CargoShipmentItem> items,
                                                    CargoPickup pickup,
                                                    List<CargoPickupItem> received) {
        return new CargoShipmentResponse(s.getId(), s.getDocNo(), s.getTrip().getId(),
                topupRequestId, s.getExpedition(), s.getTrackingNo(), s.getDestinationCity(),
                s.getDestinationLoket(), s.getShippedAt(), s.getEstimatedArrivalAt(),
                s.getTotalWeightKg(), s.getStatus(), s.getNotes(),
                items.stream().map(i -> new CargoShipmentResponse.Item(i.getId(),
                        i.getPackageLabel(), i.getPackageType(), i.getProductId(), i.getQty(),
                        i.getCondition(), i.getWeightKg())).toList(),
                pickup == null ? null : pickup.getPickedAt(),
                pickup == null ? null : pickup.getNotes(),
                received.isEmpty() ? null : received.stream()
                        .map(i -> new CargoShipmentResponse.ReceivedItem(i.getProductId(),
                                i.getCondition(), i.getQty(), i.getShippedQty(), i.getVariance()))
                        .toList(),
                s.getCreatedTz());
    }
}
