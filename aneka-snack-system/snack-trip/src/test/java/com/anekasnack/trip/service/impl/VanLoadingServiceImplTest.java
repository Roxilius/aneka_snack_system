package com.anekasnack.trip.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.stock.client.StockClient;
import com.anekasnack.stock.client.StockClient.MoveCommand;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.client.StockLocationClientResponse;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.trip.entity.PackageType;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.entity.TripVanLoading;
import com.anekasnack.trip.model.CreateVanLoadingRequest;
import com.anekasnack.trip.model.CreateVanLoadingRequest.Item;
import com.anekasnack.trip.model.VanLoadingResponse;
import com.anekasnack.trip.repository.TripVanLoadingItemRepository;
import com.anekasnack.trip.repository.TripVanLoadingRepository;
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
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Muat van (§6.1) — dua jebakan yang dikunci di sini: packing list DIAGREGASI (#7), dan
 * trip berpindah ke IN_PROGRESS sebagai AKIBAT (#8).
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class VanLoadingServiceImplTest {

    private static final UUID TRIP_ID = UUID.randomUUID();
    private static final UUID GUDANG = UUID.randomUUID();
    private static final UUID VAN = UUID.randomUUID();
    private static final UUID SANJAI = UUID.randomUUID();
    private static final UUID KERIPIK = UUID.randomUUID();
    private static final UUID AKTOR = UUID.randomUUID();

    @Mock
    private TripVanLoadingRepository loadingRepository;
    @Mock
    private TripVanLoadingItemRepository itemRepository;
    @Mock
    private TripLookup lookup;
    @Mock
    private StockClient stockClient;

    @InjectMocks
    private VanLoadingServiceImpl service;

    private Trip trip;

    @BeforeEach
    void setUp() {
        trip = new Trip();
        trip.setId(TRIP_ID);
        trip.setVanLocationId(VAN);
        trip.setStatus(TripStatus.PLANNED);

        when(lookup.resolveTripForUpdate(TRIP_ID)).thenReturn(trip);
        when(lookup.resolveLocation(any(), any(), any())).thenReturn(
                new StockLocationClientResponse(GUDANG, StockLocationType.WAREHOUSE,
                        "Gudang Utama", null, true));
        when(loadingRepository.saveAndFlush(any())).thenAnswer(inv -> {
            TripVanLoading l = inv.getArgument(0);
            l.setId(UUID.randomUUID());
            return l;
        });
    }

    @Test
    @DisplayName("dua kardus produk sama menghasilkan SATU movement agregat, bukan dua")
    void duaKardusProdukSamaJadiSatuMovement() {
        service.create(TRIP_ID, permintaan(
                kardus("Kardus A", SANJAI, 100),
                kardus("Kardus B", SANJAI, 78)), AKTOR);

        List<MoveCommand> movements = tangkapMovements();
        assertThat(movements).hasSize(1);
        MoveCommand cmd = movements.getFirst();
        assertThat(cmd.productId()).isEqualTo(SANJAI);
        assertThat(cmd.qty()).isEqualTo(178);
        assertThat(cmd.movementType()).isEqualTo(StockMovementType.TRANSFER);
        assertThat(cmd.refType()).isEqualTo(StockMovementRef.VAN_LOADING);
        assertThat(cmd.fromLocationId()).isEqualTo(GUDANG);
        assertThat(cmd.toLocationId()).isEqualTo(VAN);
    }

    @Test
    @DisplayName("produk berbeda tetap jadi movement terpisah")
    void produkBerbedaTetapTerpisah() {
        service.create(TRIP_ID, permintaan(
                kardus("A", SANJAI, 100),
                kardus("B", KERIPIK, 50)), AKTOR);

        assertThat(tangkapMovements()).hasSize(2);
    }

    @Test
    @DisplayName("trip PLANNED berubah SENDIRI jadi IN_PROGRESS dan actualStartAt terisi")
    void tripBerubahSendiriKeInProgress() {
        VanLoadingResponse hasil = service.create(TRIP_ID, permintaan(kardus("A", SANJAI, 10)),
                AKTOR);

        assertThat(trip.getStatus()).isEqualTo(TripStatus.IN_PROGRESS);
        assertThat(trip.getActualStartAt()).isNotNull();
        // Status ikut di response supaya layar gudang tak perlu memuat ulang trip hanya
        // untuk mengetahui akibat aksinya sendiri.
        assertThat(hasil.tripStatus()).isEqualTo(TripStatus.IN_PROGRESS);
    }

    @Test
    @DisplayName("muat ulang trip yang SUDAH berjalan tidak menyentuh actualStartAt")
    void muatUlangTidakMenimpaWaktuMulai() {
        trip.setStatus(TripStatus.IN_PROGRESS);

        service.create(TRIP_ID, permintaan(kardus("A", SANJAI, 10)), AKTOR);

        assertThat(trip.getActualStartAt()).isNull();
        assertThat(trip.getStatus()).isEqualTo(TripStatus.IN_PROGRESS);
    }

    @Test
    @DisplayName("trip yang sudah CLOSED tidak bisa dimuat lagi")
    void tripTertutupDitolak() {
        trip.setStatus(TripStatus.CLOSED);

        assertThatThrownBy(() -> service.create(TRIP_ID, permintaan(kardus("A", SANJAI, 10)), AKTOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("ditutup");

        verify(stockClient, never()).moveAll(any());
    }

    @Test
    @DisplayName("hanya GOOD boleh dimuat — OBBF ditolak sebelum stok bergerak")
    void hanyaBarangGoodBolehDimuat() {
        CreateVanLoadingRequest req = new CreateVanLoadingRequest(GUDANG, null,
                List.of(new Item("A", PackageType.KARDUS, SANJAI, 10, StockCondition.OBBF, null)),
                null, "Asia/Jakarta");

        assertThatThrownBy(() -> service.create(TRIP_ID, req, AKTOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("OBBF");

        verify(stockClient, never()).moveAll(any());
    }

    @Test
    @DisplayName("movement mewarisi createdTz dokumen muat van, bukan zona server")
    void movementMewarisiZonaDokumen() {
        CreateVanLoadingRequest req = new CreateVanLoadingRequest(GUDANG, null,
                List.of(new Item("A", PackageType.KARDUS, SANJAI, 10, StockCondition.GOOD, null)),
                null, "Asia/Makassar");

        service.create(TRIP_ID, req, AKTOR);

        assertThat(tangkapMovements().getFirst().createdTz()).isEqualTo("Asia/Makassar");
    }

    @SuppressWarnings("unchecked")
    private List<MoveCommand> tangkapMovements() {
        ArgumentCaptor<List<MoveCommand>> captor = ArgumentCaptor.forClass(List.class);
        verify(stockClient).moveAll(captor.capture());
        return captor.getValue();
    }

    private static CreateVanLoadingRequest permintaan(Item... items) {
        return new CreateVanLoadingRequest(GUDANG, null, List.of(items), "Muat H-1",
                "Asia/Jakarta");
    }

    private static Item kardus(String label, UUID productId, int qty) {
        return new Item(label, PackageType.KARDUS, productId, qty, StockCondition.GOOD, null);
    }
}
