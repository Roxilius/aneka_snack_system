package com.anekasnack.trip.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.stock.client.StockClient;
import com.anekasnack.stock.client.StockClient.MoveCommand;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.client.StockLocationClientResponse;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.trip.entity.CargoPickupItem;
import com.anekasnack.trip.entity.CargoShipment;
import com.anekasnack.trip.entity.CargoShipmentItem;
import com.anekasnack.trip.entity.CargoShipmentStatus;
import com.anekasnack.trip.entity.PackageType;
import com.anekasnack.trip.entity.TopupRequest;
import com.anekasnack.trip.entity.TopupRequestItem;
import com.anekasnack.trip.entity.TopupRequestStatus;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.model.CargoPickupRequest;
import com.anekasnack.trip.model.CargoPickupResponse;
import com.anekasnack.trip.model.CreateCargoShipmentRequest;
import com.anekasnack.trip.model.CreateCargoShipmentRequest.Item;
import com.anekasnack.trip.repository.CargoPickupItemRepository;
import com.anekasnack.trip.repository.CargoPickupRepository;
import com.anekasnack.trip.repository.CargoShipmentItemRepository;
import com.anekasnack.trip.repository.CargoShipmentRepository;
import com.anekasnack.trip.repository.TopupRequestItemRepository;
import com.anekasnack.trip.repository.TopupRequestRepository;
import com.anekasnack.trip.service.TripLookup;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Cargo (§6.2) — pemenuhan top-up bergerak sendiri, dan tidak ada status ARRIVED. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class CargoServiceImplTest {

    private static final UUID TRIP_ID = UUID.randomUUID();
    private static final UUID GUDANG = UUID.randomUUID();
    private static final UUID TRANSIT = UUID.randomUUID();
    private static final UUID VAN = UUID.randomUUID();
    private static final UUID SANJAI = UUID.randomUUID();
    private static final UUID KERIPIK = UUID.randomUUID();
    private static final UUID TOPUP_ID = UUID.randomUUID();
    private static final UUID AKTOR = UUID.randomUUID();

    @Mock
    private CargoShipmentRepository shipmentRepository;
    @Mock
    private CargoShipmentItemRepository shipmentItemRepository;
    @Mock
    private CargoPickupRepository pickupRepository;
    @Mock
    private CargoPickupItemRepository pickupItemRepository;
    @Mock
    private TopupRequestRepository topupRepository;
    @Mock
    private TopupRequestItemRepository topupItemRepository;
    @Mock
    private TripLookup lookup;
    @Mock
    private StockClient stockClient;
    @Mock
    private DocumentNumberClient documentNumberClient;
    @Mock
    private EntityManager entityManager;

    @InjectMocks
    private CargoServiceImpl service;

    private Trip trip;
    private TopupRequest topup;

    @BeforeEach
    void setUp() {
        trip = new Trip();
        trip.setId(TRIP_ID);
        trip.setVanLocationId(VAN);
        trip.setStatus(TripStatus.IN_PROGRESS);

        topup = new TopupRequest();
        topup.setId(TOPUP_ID);
        topup.setTrip(trip);
        topup.setStatus(TopupRequestStatus.PENDING);

        when(lookup.resolveTrip(TRIP_ID)).thenReturn(trip);
        when(lookup.resolveLocation(any(), any(), any())).thenReturn(
                new StockLocationClientResponse(GUDANG, StockLocationType.WAREHOUSE,
                        "Gudang Utama", null, true));
        when(stockClient.findTransitLocation()).thenReturn(Optional.of(TRANSIT));
        when(documentNumberClient.next("CG")).thenReturn("CG-0826-000001");
        when(shipmentRepository.saveAndFlush(any())).thenAnswer(inv -> {
            CargoShipment s = inv.getArgument(0);
            s.setId(UUID.randomUUID());
            return s;
        });
        when(topupRepository.findForUpdate(TOPUP_ID)).thenReturn(Optional.of(topup));
        // `variance` adalah kolom GENERATED: service menyimpan lalu me-refresh baris untuk
        // membacanya kembali dari database. Di sini database itulah yang ditiru — supaya
        // tidak ada tempat kedua di kode produksi yang menghitung angka selisih sendiri.
        doAnswer(inv -> {
            CargoPickupItem item = inv.getArgument(0);
            item.setVariance(item.getQty() - item.getShippedQty());
            return null;
        }).when(entityManager).refresh(any());
    }

    @Test
    @DisplayName("kirim cargo: stok keluar gudang masuk CARGO_IN_TRANSIT, status IN_TRANSIT")
    void kirimCargoMemindahkanStokKeTransit() {
        var hasil = service.createShipment(permintaanKirim(baris(SANJAI, 50)), AKTOR);

        assertThat(hasil.status()).isEqualTo(CargoShipmentStatus.IN_TRANSIT);
        assertThat(hasil.docNo()).isEqualTo("CG-0826-000001");
        MoveCommand cmd = tangkapMovements().getFirst();
        assertThat(cmd.fromLocationId()).isEqualTo(GUDANG);
        assertThat(cmd.toLocationId()).isEqualTo(TRANSIT);
        assertThat(cmd.refType()).isEqualTo(StockMovementRef.CARGO_SHIPMENT);
    }

    @Test
    @DisplayName("packing list cargo ikut diagregasi per (produk, kondisi)")
    void packingListCargoDiagregasi() {
        service.createShipment(permintaanKirim(baris(SANJAI, 30), baris(SANJAI, 20)), AKTOR);

        List<MoveCommand> movements = tangkapMovements();
        assertThat(movements).hasSize(1);
        assertThat(movements.getFirst().qty()).isEqualTo(50);
    }

    @Test
    @DisplayName("qty terkirim ≥ diminta untuk SETIAP produk → FULFILLED")
    void pemenuhanPenuh() {
        when(topupItemRepository.findByRequestIdIn(List.of(TOPUP_ID)))
                .thenReturn(List.of(itemTopup(SANJAI, 50)));

        service.createShipment(permintaanKirimTopup(baris(SANJAI, 50)), AKTOR);

        assertThat(topup.getStatus()).isEqualTo(TopupRequestStatus.FULFILLED);
        assertThat(topup.getCargoShipment()).isNotNull();
    }

    @Test
    @DisplayName("kurang pada salah satu produk → PARTIALLY_FULFILLED")
    void pemenuhanSebagian() {
        when(topupItemRepository.findByRequestIdIn(List.of(TOPUP_ID)))
                .thenReturn(List.of(itemTopup(SANJAI, 50), itemTopup(KERIPIK, 20)));

        service.createShipment(permintaanKirimTopup(baris(SANJAI, 50)), AKTOR);

        assertThat(topup.getStatus()).isEqualTo(TopupRequestStatus.PARTIALLY_FULFILLED);
    }

    @Test
    @DisplayName("total pcs sama tapi produknya beda tetap SEBAGIAN — dibandingkan per produk")
    void totalSamaProdukBedaTetapSebagian() {
        when(topupItemRepository.findByRequestIdIn(List.of(TOPUP_ID)))
                .thenReturn(List.of(itemTopup(SANJAI, 100), itemTopup(KERIPIK, 100)));

        // 200 pcs terkirim, 200 pcs diminta — tetapi sales tidak menerima keripik sama sekali.
        service.createShipment(permintaanKirimTopup(baris(SANJAI, 200)), AKTOR);

        assertThat(topup.getStatus()).isEqualTo(TopupRequestStatus.PARTIALLY_FULFILLED);
    }

    @Test
    @DisplayName("permintaan yang sudah DITOLAK tidak bisa dipenuhi diam-diam")
    void permintaanDitolakTidakBisaDipenuhi() {
        topup.setStatus(TopupRequestStatus.REJECTED);

        assertThatThrownBy(() -> service.createShipment(permintaanKirimTopup(baris(SANJAI, 10)),
                AKTOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("ditolak");
    }

    @Test
    @DisplayName("ambil cargo: IN_TRANSIT → PICKED_UP langsung, tanpa singgah di ARRIVED")
    void ambilCargoLangsungPickedUp() {
        CargoShipment shipment = siapDiambil(barisKirim(SANJAI, 50));

        CargoPickupResponse hasil = service.pickup(shipment.getId(), new CargoPickupRequest(
                null, "Diambil di loket", List.of(new CargoPickupRequest.ReceivedItem(
                SANJAI, 50, StockCondition.GOOD)), "Asia/Makassar"), AKTOR);

        assertThat(hasil.shipmentStatus()).isEqualTo(CargoShipmentStatus.PICKED_UP);
        assertThat(hasil.vanLocationId()).isEqualTo(VAN);
        List<MoveCommand> movements = tangkapMovements();
        // Terima persis sebanyak surat jalan → satu TRANSFER saja, tanpa penyesuaian.
        assertThat(movements).hasSize(1);
        MoveCommand cmd = movements.getFirst();
        assertThat(cmd.fromLocationId()).isEqualTo(TRANSIT);
        assertThat(cmd.toLocationId()).isEqualTo(VAN);
        assertThat(cmd.refType()).isEqualTo(StockMovementRef.CARGO_PICKUP);
        // Zona diwarisi dari PENGAMBILAN (loket kota tujuan), bukan dari pengirimannya.
        assertThat(cmd.createdTz()).isEqualTo("Asia/Makassar");
    }

    @Test
    @DisplayName("cargo yang sudah diambil tidak bisa diambil lagi")
    void cargoSudahDiambilDitolak() {
        CargoShipment shipment = shipmentTersimpan();
        shipment.setStatus(CargoShipmentStatus.PICKED_UP);
        when(shipmentRepository.findForUpdate(shipment.getId())).thenReturn(Optional.of(shipment));

        assertThatThrownBy(() -> service.pickup(shipment.getId(), new CargoPickupRequest(null,
                null, List.of(new CargoPickupRequest.ReceivedItem(SANJAI, 1, StockCondition.GOOD)),
                "Asia/Jakarta"), AKTOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("PICKED_UP");

        verify(stockClient, never()).moveAll(any());
    }

    @Test
    @DisplayName("lokasi transit belum ada → ditolak jelas, bukan NullPointerException")
    void tanpaLokasiTransitDitolak() {
        when(stockClient.findTransitLocation()).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.createShipment(permintaanKirim(baris(SANJAI, 10)), AKTOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("CARGO_IN_TRANSIT");
    }

    private CargoShipment shipmentTersimpan() {
        CargoShipment shipment = new CargoShipment();
        shipment.setId(UUID.randomUUID());
        shipment.setDocNo("CG-0826-000001");
        shipment.setTrip(trip);
        shipment.setStatus(CargoShipmentStatus.IN_TRANSIT);
        shipment.setCreatedTz("Asia/Jakarta");
        return shipment;
    }

    /** Kiriman IN_TRANSIT beserta surat jalannya, siap dipanggil {@code pickup()}. */
    private CargoShipment siapDiambil(CargoShipmentItem... packingList) {
        CargoShipment shipment = shipmentTersimpan();
        when(shipmentRepository.findForUpdate(shipment.getId())).thenReturn(Optional.of(shipment));
        when(shipmentItemRepository.findByShipmentIdIn(List.of(shipment.getId())))
                .thenReturn(List.of(packingList));
        when(pickupRepository.saveAndFlush(any())).thenAnswer(inv -> {
            var p = (com.anekasnack.trip.entity.CargoPickup) inv.getArgument(0);
            p.setId(UUID.randomUUID());
            return p;
        });
        return shipment;
    }

    private static CargoShipmentItem barisKirim(UUID productId, int qty) {
        CargoShipmentItem item = new CargoShipmentItem();
        item.setProductId(productId);
        item.setQty(qty);
        item.setCondition(StockCondition.GOOD);
        return item;
    }

    @SuppressWarnings("unchecked")
    private List<MoveCommand> tangkapMovements() {
        ArgumentCaptor<List<MoveCommand>> captor = ArgumentCaptor.forClass(List.class);
        verify(stockClient).moveAll(captor.capture());
        return captor.getValue();
    }

    private static CreateCargoShipmentRequest permintaanKirim(Item... items) {
        return new CreateCargoShipmentRequest(TRIP_ID, null, GUDANG, "Indah Cargo", "IC-1",
                "Sidempuan", null, null, null, null, null, List.of(items), "Asia/Jakarta");
    }

    private static CreateCargoShipmentRequest permintaanKirimTopup(Item... items) {
        return new CreateCargoShipmentRequest(TRIP_ID, TOPUP_ID, GUDANG, "Indah Cargo", "IC-1",
                "Sidempuan", null, null, null, null, null, List.of(items), "Asia/Jakarta");
    }

    private static Item baris(UUID productId, int qty) {
        return new Item(null, PackageType.KARDUS, productId, qty, StockCondition.GOOD, null);
    }

    private static TopupRequestItem itemTopup(UUID productId, int qty) {
        TopupRequestItem item = new TopupRequestItem();
        item.setProductId(productId);
        item.setQty(qty);
        return item;
    }
}
