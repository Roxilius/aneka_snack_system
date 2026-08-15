package com.anekasnack.trip.service.impl;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.auth.client.UserClientResponse;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.master.client.RouteClient;
import com.anekasnack.master.client.RouteClientResponse;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.sales.client.SalesTripClient;
import com.anekasnack.sales.client.TripSalesTotals;
import com.anekasnack.stock.client.StockClient;
import com.anekasnack.stock.client.StockLocationClientResponse;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.entity.TripClosure;
import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.model.CloseTripRequest;
import com.anekasnack.trip.model.CreateTripRequest;
import com.anekasnack.trip.model.TripClosureResponse;
import com.anekasnack.trip.model.TripDetailResponse;
import com.anekasnack.trip.repository.TripClosureRepository;
import com.anekasnack.trip.repository.TripExpenseRepository;
import com.anekasnack.trip.repository.TripRepository;
import com.anekasnack.trip.service.TripLookup;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Trip: buat (E1/E2), detail, tutup (§6.1). */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class TripServiceImplTest {

    private static final UUID TRIP_ID = UUID.randomUUID();
    private static final UUID RUTE = UUID.randomUUID();
    private static final UUID SALES = UUID.randomUUID();
    private static final UUID VAN = UUID.randomUUID();
    private static final UUID AKTOR = UUID.randomUUID();

    @Mock
    private TripRepository tripRepository;
    @Mock
    private TripClosureRepository tripClosureRepository;
    @Mock
    private TripExpenseRepository tripExpenseRepository;
    @Mock
    private TripLookup lookup;
    @Mock
    private RouteClient routeClient;
    @Mock
    private UserClient userClient;
    @Mock
    private StockClient stockClient;
    @Mock
    private SalesTripClient salesTripClient;
    @Mock
    private DocumentNumberClient documentNumberClient;

    @InjectMocks
    private TripServiceImpl service;

    private Trip trip;

    @BeforeEach
    void setUp() {
        trip = new Trip();
        trip.setId(TRIP_ID);
        trip.setRouteId(RUTE);
        trip.setSalesUserId(SALES);
        trip.setVanLocationId(VAN);
        trip.setStatus(TripStatus.IN_PROGRESS);

        when(routeClient.getRoutes(anyCollection())).thenReturn(
                Map.of(RUTE, new RouteClientResponse(RUTE, "Rute Aceh", true, 5)));
        when(userClient.getUsers(anyCollection())).thenReturn(
                List.of(new UserClientResponse(SALES, "Budi Sales", "sales@anekasnack.com")));
        when(lookup.resolveTrip(TRIP_ID)).thenReturn(trip);
        when(lookup.resolveTripForUpdate(TRIP_ID)).thenReturn(trip);
        when(salesTripClient.totalsByTrip(TRIP_ID)).thenReturn(TripSalesTotals.empty());
        when(tripRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(tripClosureRepository.save(any())).thenAnswer(inv -> {
            TripClosure c = inv.getArgument(0);
            c.setId(UUID.randomUUID());
            return c;
        });
        when(documentNumberClient.next("TR")).thenReturn("TR-0826-000001");
    }

    // ── Buat ────────────────────────────────────────────────────────────────

    @Test
    @DisplayName("E1: sales yang sudah menjalankan trip lain ditolak")
    void satuSalesSatuTripBerjalan() {
        when(tripRepository.existsBySalesUserIdAndStatus(SALES, TripStatus.IN_PROGRESS))
                .thenReturn(true);

        assertThatThrownBy(() -> service.create(permintaanBuat(), AKTOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("trip lain");

        verify(tripRepository, never()).save(any());
    }

    @Test
    @DisplayName("E2: rute tanpa outlet ditolak — trip menyusuri daftar kunjungan")
    void ruteTanpaOutletDitolak() {
        when(routeClient.countOutlets(RUTE)).thenReturn(0);

        assertThatThrownBy(() -> service.create(permintaanBuat(), AKTOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("outlet");

        verify(tripRepository, never()).save(any());
    }

    @Test
    @DisplayName("vanLocationId yang ternyata gudang ditolak lewat TripLookup")
    void lokasiVanDivalidasiTipenya() {
        when(routeClient.countOutlets(RUTE)).thenReturn(5);
        when(lookup.resolveLocation(any(), any(), any()))
                .thenThrow(new BusinessException(
                        com.anekasnack.platform.client.ErrorCode.VALIDATION_FAILED,
                        "vanLocationId harus lokasi bertipe VAN"));

        assertThatThrownBy(() -> service.create(permintaanBuat(), AKTOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("VAN");
    }

    @Test
    @DisplayName("trip baru berstatus PLANNED — tidak ada aksi 'Mulai trip'")
    void tripBaruBerstatusPlanned() {
        when(routeClient.countOutlets(RUTE)).thenReturn(5);
        when(lookup.resolveLocation(any(), any(), any())).thenReturn(
                new StockLocationClientResponse(VAN, StockLocationType.VAN, "Van A", SALES, true));

        assertThat(service.create(permintaanBuat(), AKTOR).status()).isEqualTo(TripStatus.PLANNED);
    }

    // ── Daftar & detail ─────────────────────────────────────────────────────

    @Test
    @DisplayName("nama rute & sales ditanyakan SEKALI per halaman, bukan per baris")
    void namaDilengkapiBatchSekaliPerHalaman() {
        Trip lain = new Trip();
        lain.setId(UUID.randomUUID());
        lain.setRouteId(RUTE);
        lain.setSalesUserId(SALES);
        lain.setStatus(TripStatus.PLANNED);
        Page<Trip> page = new PageImpl<>(List.of(trip, lain), PageRequest.of(0, 20), 2);
        when(tripRepository.search(null, null, PageRequest.of(0, 20))).thenReturn(page);

        var hasil = service.list(null, null, PageRequest.of(0, 20));

        assertThat(hasil.content()).hasSize(2);
        assertThat(hasil.content().getFirst().routeName()).isEqualTo("Rute Aceh");
        assertThat(hasil.content().getFirst().salesUserName()).isEqualTo("Budi Sales");
        verify(routeClient, times(1)).getRoutes(anyCollection());
        verify(userClient, times(1)).getUsers(anyCollection());
    }

    @Test
    @DisplayName("ringkasan: totalExpense hidup meski angka penjualan masih nol (T-2)")
    void ringkasanBiayaHidupSaatPenjualanNol() {
        when(tripExpenseRepository.sumByTrip(TRIP_ID)).thenReturn(1_500_000L);

        TripDetailResponse.Summary summary = service.detail(TRIP_ID).summary();

        assertThat(summary.totalExpense()).isEqualTo(1_500_000L);
        assertThat(summary.totalSales()).isZero();
        assertThat(summary.totalCashCollected()).isZero();
        // seharusnya_setor = 0 tunai − 1.500.000 biaya. Negatif, dan itu memang benar:
        // sales sudah mengeluarkan uang tanpa satu pun penerimaan tercatat.
        assertThat(summary.expectedDeposit()).isEqualTo(-1_500_000L);
    }

    @Test
    @DisplayName("expectedDeposit = tunai − biaya, tanpa komponen refund")
    void setoranSeharusnyaTanpaRefund() {
        when(salesTripClient.totalsByTrip(TRIP_ID))
                .thenReturn(new TripSalesTotals(28_500_000L, 14_000_000L, 4_000_000L, 10_500_000L));
        when(tripExpenseRepository.sumByTrip(TRIP_ID)).thenReturn(1_500_000L);

        assertThat(service.detail(TRIP_ID).summary().expectedDeposit())
                .isEqualTo(12_500_000L);
    }

    // ── Tutup ───────────────────────────────────────────────────────────────

    @Test
    @DisplayName("E1: van belum kosong → ditolak, dan pesannya menyebut berapa yang tersisa")
    void vanBelumKosongDitolak() {
        when(stockClient.totalQtyByLocation(VAN)).thenReturn(37L);

        assertThatThrownBy(() -> service.close(TRIP_ID, permintaanTutup(), AKTOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("37");

        verify(tripClosureRepository, never()).save(any());
        assertThat(trip.getStatus()).isEqualTo(TripStatus.IN_PROGRESS);
    }

    @Test
    @DisplayName("guard van menghitung SEMUA kondisi — sisa SPOILED pun menahan penutupan")
    void sisaBarangRusakIkutMenahan() {
        // totalQtyByLocation memang menjumlahkan seluruh kondisi (lihat
        // StockBalanceRepository.sumQtyByLocation); di sini yang diuji adalah bahwa
        // service memakai angka itu apa adanya, bukan menyaring yang layak jual.
        when(stockClient.totalQtyByLocation(VAN)).thenReturn(5L);

        assertThatThrownBy(() -> service.close(TRIP_ID, permintaanTutup(), AKTOR))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    @DisplayName("E2: trip yang sudah CLOSED → TRIP_NOT_ACTIVE, bukan pesan van")
    void tripSudahDitutupDitolak() {
        trip.setStatus(TripStatus.CLOSED);

        assertThatThrownBy(() -> service.close(TRIP_ID, permintaanTutup(), AKTOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("sudah ditutup");

        // Guard van tidak sempat dijalankan: penutupan ulang harus menjawab "sudah
        // ditutup", bukan "van kosong" yang membingungkan.
        verify(stockClient, never()).totalQtyByLocation(any());
    }

    @Test
    @DisplayName("van kosong: closure terbit ber-TR, trip CLOSED, actualEndAt terisi")
    void penutupanBerhasil() {
        when(stockClient.totalQtyByLocation(VAN)).thenReturn(0L);
        when(tripExpenseRepository.sumByTrip(TRIP_ID)).thenReturn(1_500_000L);

        TripClosureResponse hasil = service.close(TRIP_ID, permintaanTutup(), AKTOR);

        assertThat(hasil.docNo()).isEqualTo("TR-0826-000001");
        assertThat(hasil.cashDeposited()).isEqualTo(12_500_000L);
        assertThat(hasil.totalExpense()).isEqualTo(1_500_000L);
        assertThat(trip.getStatus()).isEqualTo(TripStatus.CLOSED);
        assertThat(trip.getActualEndAt()).isNotNull();
    }

    @Test
    @DisplayName("penutupan mewarisi createdTz dari klien, bukan zona server")
    void penutupanMewarisiZonaKlien() {
        when(stockClient.totalQtyByLocation(VAN)).thenReturn(0L);

        TripClosureResponse hasil = service.close(TRIP_ID,
                new CloseTripRequest(0L, null, "Asia/Makassar"), AKTOR);

        assertThat(hasil.createdTz()).isEqualTo("Asia/Makassar");
    }

    // ── Trip berjalan milik sendiri (GET /trips/current, §6.1) ──────────────

    @Test
    @DisplayName("trip IN_PROGRESS menang atas yang PLANNED — itulah yang bisa dikerjakan hari ini")
    void currentMendahulukanTripBerjalan() {
        when(tripRepository.findFirstBySalesUserIdAndStatus(SALES, TripStatus.IN_PROGRESS))
                .thenReturn(java.util.Optional.of(trip));

        assertThat(service.findCurrentForSales(SALES))
                .get()
                .satisfies(t -> {
                    assertThat(t.status()).isEqualTo(TripStatus.IN_PROGRESS);
                    assertThat(t.routeName()).isEqualTo("Rute Aceh");
                    assertThat(t.salesUserName()).isEqualTo("Budi Sales");
                });

        // Cadangan PLANNED tak boleh ikut ditanyakan bila yang berjalan sudah ada —
        // satu query tambahan per pembukaan layar sales, untuk jawaban yang dibuang.
        verify(tripRepository, never())
                .findFirstBySalesUserIdAndStatusOrderByPlannedStartDateAscIdAsc(any(), any());
    }

    @Test
    @DisplayName("tanpa trip berjalan, yang dibalas trip PLANNED terdekat")
    void currentJatuhKePlannedTerdekat() {
        Trip terjadwal = new Trip();
        terjadwal.setId(UUID.randomUUID());
        terjadwal.setRouteId(RUTE);
        terjadwal.setSalesUserId(SALES);
        terjadwal.setVanLocationId(VAN);
        terjadwal.setStatus(TripStatus.PLANNED);
        terjadwal.setPlannedStartDate(LocalDate.of(2026, 8, 20));

        when(tripRepository.findFirstBySalesUserIdAndStatus(SALES, TripStatus.IN_PROGRESS))
                .thenReturn(java.util.Optional.empty());
        when(tripRepository.findFirstBySalesUserIdAndStatusOrderByPlannedStartDateAscIdAsc(
                SALES, TripStatus.PLANNED)).thenReturn(java.util.Optional.of(terjadwal));

        // Statusnya ikut dibawa justru supaya klien bisa mematikan aksi yang pasti
        // ditolak server: biaya, ambil cargo, dan titip semuanya menuntut IN_PROGRESS.
        assertThat(service.findCurrentForSales(SALES))
                .get()
                .satisfies(t -> assertThat(t.status()).isEqualTo(TripStatus.PLANNED));
    }

    @Test
    @DisplayName("sales antar-trip menjawab kosong — keadaan normal, bukan kesalahan")
    void currentKosongSaatAntarTrip() {
        when(tripRepository.findFirstBySalesUserIdAndStatus(SALES, TripStatus.IN_PROGRESS))
                .thenReturn(java.util.Optional.empty());
        when(tripRepository.findFirstBySalesUserIdAndStatusOrderByPlannedStartDateAscIdAsc(
                SALES, TripStatus.PLANNED)).thenReturn(java.util.Optional.empty());

        assertThat(service.findCurrentForSales(SALES)).isEmpty();
        // Tak ada trip berarti tak ada nama yang perlu dilengkapi — memanggil client
        // lintas modul untuk himpunan kosong adalah dua permintaan jaringan sia-sia
        // pada layar yang paling sering dibuka.
        verify(routeClient, never()).getRoutes(anyCollection());
        verify(userClient, never()).getUsers(anyCollection());
    }

    private static CreateTripRequest permintaanBuat() {
        return new CreateTripRequest(RUTE, SALES, VAN, LocalDate.of(2026, 8, 20),
                LocalDate.of(2026, 9, 3), "Trip Aceh", "Asia/Jakarta");
    }

    private static CloseTripRequest permintaanTutup() {
        return new CloseTripRequest(12_500_000L, "Setoran terverifikasi", "Asia/Jakarta");
    }
}
