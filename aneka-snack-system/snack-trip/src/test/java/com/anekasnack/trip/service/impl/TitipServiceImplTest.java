package com.anekasnack.trip.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.stock.client.StockClient;
import com.anekasnack.stock.client.StockClient.MoveCommand;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.client.StockLocationClientResponse;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.TitipPlaceKind;
import com.anekasnack.trip.entity.PackageType;
import com.anekasnack.trip.entity.StockTitip;
import com.anekasnack.trip.entity.StockTitipItem;
import com.anekasnack.trip.entity.StockTitipStatus;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.model.CreateTitipRequest;
import com.anekasnack.trip.model.CreateTitipRequest.Item;
import com.anekasnack.trip.model.CreateTitipRequest.TitipPlace;
import com.anekasnack.trip.model.StockTitipResponse;
import com.anekasnack.trip.model.TitipPickupRequest;
import com.anekasnack.trip.model.TitipPickupResponse;
import com.anekasnack.trip.repository.StockTitipItemRepository;
import com.anekasnack.trip.repository.StockTitipRepository;
import com.anekasnack.trip.service.TripLookup;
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
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Titip barang (§6.4) — parkir stok, ambil sebagian, bertahan lintas-trip. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class TitipServiceImplTest {

    private static final UUID TRIP_ID = UUID.randomUUID();
    private static final UUID VAN = UUID.randomUUID();
    private static final UUID LOKASI_TITIP = UUID.randomUUID();
    private static final UUID TITIP_ID = UUID.randomUUID();
    private static final UUID SANJAI = UUID.randomUUID();
    private static final UUID AKTOR = UUID.randomUUID();

    @Mock
    private StockTitipRepository titipRepository;
    @Mock
    private StockTitipItemRepository itemRepository;
    @Mock
    private TripLookup lookup;
    @Mock
    private StockClient stockClient;
    @Mock
    private ProductClient productClient;

    @InjectMocks
    private TitipServiceImpl service;

    private Trip trip;
    private StockTitip titip;

    @BeforeEach
    void setUp() {
        trip = new Trip();
        trip.setId(TRIP_ID);
        trip.setVanLocationId(VAN);
        trip.setStatus(TripStatus.IN_PROGRESS);

        titip = new StockTitip();
        titip.setId(TITIP_ID);
        titip.setTrip(trip);
        titip.setTitipLocationId(LOKASI_TITIP);
        titip.setStatus(StockTitipStatus.OPEN);

        when(lookup.resolveTrip(TRIP_ID)).thenReturn(trip);
        when(lookup.resolveLocation(any(), any(), any())).thenReturn(
                new StockLocationClientResponse(VAN, StockLocationType.VAN, "Van A", null, true));
        when(stockClient.findOrCreateTitipLocation(any(), any())).thenReturn(LOKASI_TITIP);
        when(productClient.getProducts(anyCollection())).thenReturn(Map.of());
        when(titipRepository.saveAndFlush(any())).thenAnswer(inv -> {
            StockTitip t = inv.getArgument(0);
            t.setId(TITIP_ID);
            return t;
        });
        when(titipRepository.findForUpdate(TITIP_ID)).thenReturn(Optional.of(titip));
    }

    @Test
    @DisplayName("titip: stok keluar van masuk lokasi titip ad-hoc, status OPEN")
    void titipMemindahkanStokKeLokasiTitip() {
        StockTitipResponse hasil = service.create(permintaanTitip(40), AKTOR);

        assertThat(hasil.status()).isEqualTo(StockTitipStatus.OPEN);
        assertThat(hasil.titipLocationId()).isEqualTo(LOKASI_TITIP);
        MoveCommand cmd = tangkapMovements().getFirst();
        assertThat(cmd.fromLocationId()).isEqualTo(VAN);
        assertThat(cmd.toLocationId()).isEqualTo(LOKASI_TITIP);
        assertThat(cmd.refType()).isEqualTo(StockMovementRef.CARGO_TITIP);
        assertThat(cmd.createdTz()).isEqualTo("Asia/Makassar");
    }

    @Test
    @DisplayName("ambil sebagian: pickedQty naik, sisanya TETAP OPEN")
    void ambilSebagianTetapOpen() {
        StockTitipItem item = itemTitip(100, 0);
        when(itemRepository.findByTitipId(TITIP_ID)).thenReturn(List.of(item));

        TitipPickupResponse hasil = service.pickup(permintaanAmbil(item.getId(), 40), AKTOR);

        assertThat(item.getPickedQty()).isEqualTo(40);
        assertThat(titip.getStatus()).isEqualTo(StockTitipStatus.OPEN);
        assertThat(hasil.titipStatus()).isEqualTo(StockTitipStatus.OPEN);
        assertThat(hasil.items().getFirst().remainingQty()).isEqualTo(60);
    }

    @Test
    @DisplayName("ambil sampai habis: status jadi PICKED_UP")
    void ambilSeluruhnyaJadiPickedUp() {
        StockTitipItem item = itemTitip(100, 60);
        when(itemRepository.findByTitipId(TITIP_ID)).thenReturn(List.of(item));

        service.pickup(permintaanAmbil(item.getId(), 40), AKTOR);

        assertThat(titip.getStatus()).isEqualTo(StockTitipStatus.PICKED_UP);
    }

    @Test
    @DisplayName("satu baris habis tapi baris lain bersisa → tetap OPEN")
    void satuBarisHabisBelumCukup() {
        StockTitipItem habis = itemTitip(50, 0);
        StockTitipItem sisa = itemTitip(30, 0);
        when(itemRepository.findByTitipId(TITIP_ID)).thenReturn(List.of(habis, sisa));

        service.pickup(permintaanAmbil(habis.getId(), 50), AKTOR);

        assertThat(titip.getStatus()).isEqualTo(StockTitipStatus.OPEN);
    }

    @Test
    @DisplayName("mengambil melebihi sisa ditolak dengan angka sisanya, bukan 500 dari CHECK")
    void ambilMelebihiSisaDitolak() {
        StockTitipItem item = itemTitip(100, 80);
        when(itemRepository.findByTitipId(TITIP_ID)).thenReturn(List.of(item));

        assertThatThrownBy(() -> service.pickup(permintaanAmbil(item.getId(), 30), AKTOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("20");

        verify(stockClient, never()).moveAll(any());
    }

    @Test
    @DisplayName("baris milik dokumen titip lain ditolak")
    void barisMilikDokumenLainDitolak() {
        when(itemRepository.findByTitipId(TITIP_ID)).thenReturn(List.of(itemTitip(100, 0)));

        assertThatThrownBy(() -> service.pickup(permintaanAmbil(UUID.randomUUID(), 10), AKTOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("bukan milik dokumen ini");
    }

    @Test
    @DisplayName("titipan trip yang sudah DITUTUP tetap bisa diambil — bertahan lintas-trip")
    void titipanBisaDiambilSetelahTripDitutup() {
        trip.setStatus(TripStatus.CLOSED);
        StockTitipItem item = itemTitip(100, 0);
        when(itemRepository.findByTitipId(TITIP_ID)).thenReturn(List.of(item));

        // Sengaja TIDAK memanggil ensureInProgress di jalur pickup: barang yang belum
        // diambil tidak berhenti menjadi milik perusahaan hanya karena perjalanannya
        // selesai (UC-O-17 Alt-A).
        TitipPickupResponse hasil = service.pickup(permintaanAmbil(item.getId(), 40), AKTOR);

        assertThat(hasil.items().getFirst().remainingQty()).isEqualTo(60);
    }

    @Test
    @DisplayName("dokumen titip yang seluruhnya sudah diambil menolak pengambilan lagi")
    void titipYangSudahHabisDitolak() {
        titip.setStatus(StockTitipStatus.PICKED_UP);

        assertThatThrownBy(() -> service.pickup(permintaanAmbil(UUID.randomUUID(), 1), AKTOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("sudah diambil");
    }

    @SuppressWarnings("unchecked")
    private List<MoveCommand> tangkapMovements() {
        ArgumentCaptor<List<MoveCommand>> captor = ArgumentCaptor.forClass(List.class);
        verify(stockClient).moveAll(captor.capture());
        return captor.getValue();
    }

    private static CreateTitipRequest permintaanTitip(int qty) {
        return new CreateTitipRequest(TRIP_ID, VAN,
                new TitipPlace("Rumah Pak Budi, Medan", TitipPlaceKind.OTHER), null, "Van penuh",
                List.of(new Item("Kardus C", PackageType.KARDUS, SANJAI, StockCondition.GOOD,
                        qty, null)),
                "Asia/Makassar");
    }

    private static TitipPickupRequest permintaanAmbil(UUID titipItemId, int qty) {
        return new TitipPickupRequest(TITIP_ID, null, null,
                List.of(new TitipPickupRequest.Item(titipItemId, qty)), "Asia/Jakarta");
    }

    private StockTitipItem itemTitip(int qty, int pickedQty) {
        StockTitipItem item = new StockTitipItem();
        item.setId(UUID.randomUUID());
        item.setTitip(titip);
        item.setProductId(SANJAI);
        item.setCondition(StockCondition.GOOD);
        item.setQty(qty);
        item.setPickedQty(pickedQty);
        return item;
    }
}
