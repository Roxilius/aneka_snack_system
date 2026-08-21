package com.anekasnack.trip.repository;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.master.client.RouteClient;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.platform.testsupport.PostgresIT;
import com.anekasnack.sales.client.SalesTripClient;
import com.anekasnack.sales.client.TripSalesTotals;
import com.anekasnack.stock.client.StockClient;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.client.StockLocationClientResponse;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.client.TitipPlaceKind;
import com.anekasnack.trip.entity.ExpenseCategory;
import com.anekasnack.trip.entity.PackageType;
import com.anekasnack.trip.entity.StockTitipStatus;
import com.anekasnack.trip.entity.TopupRequestStatus;
import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.model.CargoShipmentResponse;
import com.anekasnack.trip.model.CloseTripRequest;
import com.anekasnack.trip.model.CreateCargoShipmentRequest;
import com.anekasnack.trip.model.CreateExpenseRequest;
import com.anekasnack.trip.model.CreateTitipRequest;
import com.anekasnack.trip.model.CreateTopupRequest;
import com.anekasnack.trip.model.CreateTripRequest;
import com.anekasnack.trip.model.CreateVanLoadingRequest;
import com.anekasnack.trip.model.StockTitipResponse;
import com.anekasnack.trip.model.TitipPickupRequest;
import com.anekasnack.trip.model.TopupRequestResponse;
import com.anekasnack.trip.service.CargoService;
import com.anekasnack.trip.service.TitipService;
import com.anekasnack.trip.service.TopupService;
import com.anekasnack.trip.service.TripExpenseService;
import com.anekasnack.trip.service.TripService;
import com.anekasnack.trip.service.VanLoadingService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.when;

/**
 * Query &amp; constraint modul trip terhadap PostgreSQL nyata + seed asli V009/V010.
 *
 * <p>Yang hanya jujur terbukti di sini, bukan di unit test: filter berparameter NULL,
 * agregat {@code group by} biaya per kategori yang benar-benar dihitung DATABASE,
 * constraint {@code CHECK (picked_qty &lt;= qty)}, dan perpindahan status yang menembus
 * flush ke tabel sungguhan.</p>
 *
 * <p><b>Client lintas modul di-mock</b> ({@code StockClient}, {@code RouteClient},
 * {@code UserClient}, {@code ProductClient}, {@code SalesTripClient},
 * {@code DocumentNumberClient}) — implementasinya hidup di modul LAIN, jadi konteks
 * modul ini tidak bisa merakitnya. Pola yang sama dipakai {@code SalesRepositoryIT} dan
 * {@code MasterRepositoryIT}.</p>
 *
 * <p><b>Ini bukan kekurangan, melainkan yang memang benar.</b> Bila modul trip kelak
 * dipecah menjadi service tersendiri, panggilan-panggilan itu memang melintasi batas
 * proses dan tidak bisa lagi dijalankan sungguhan dari sini. IT yang menuntut seluruh
 * implementasi dirakit bersama justru akan menyemen monolitnya — dan gagal pada hari
 * pemisahan itu. Perilaku di seberang batas diuji di modul pemiliknya
 * ({@code StockRepositoryIT} untuk penguncian saldo &amp; {@code STOCK_INSUFFICIENT}),
 * sedangkan perakitannya dibuktikan lewat verifikasi ke backend berjalan.</p>
 */
@Transactional
class TripRepositoryIT extends PostgresIT {

    private static final Pageable PAGE = PageRequest.of(0, 20);

    @Autowired
    private TripService tripService;
    @Autowired
    private VanLoadingService vanLoadingService;
    @Autowired
    private CargoService cargoService;
    @Autowired
    private TopupService topupService;
    @Autowired
    private TitipService titipService;
    @Autowired
    private TripExpenseService expenseService;
    @Autowired
    private TripRepository tripRepository;
    @Autowired
    private TripExpenseRepository expenseRepository;
    @Autowired
    private StockTitipItemRepository titipItemRepository;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private EntityManager entityManager;

    @MockitoBean
    private StockClient stockClient;
    @MockitoBean
    private RouteClient routeClient;
    @MockitoBean
    private UserClient userClient;
    @MockitoBean
    private ProductClient productClient;
    @MockitoBean
    private SalesTripClient salesTripClient;
    @MockitoBean
    private DocumentNumberClient documentNumberClient;

    private UUID owner;
    private UUID sales;
    private UUID rute;
    private UUID gudang;
    private UUID van;
    private UUID transit;
    private UUID sanjai;
    private UUID tripBerjalan;

    @BeforeEach
    void setUp() {
        owner = uuid("select id from auth.users where email = 'owner@anekasnack.com'");
        sales = uuid("select id from auth.users where email = 'sales@anekasnack.com'");
        rute = uuid("select id from master.routes where name = 'Rute Aceh'");
        gudang = uuid("select id from stock.stock_locations where type = 'WAREHOUSE' limit 1");
        van = uuid("select id from stock.stock_locations where type = 'VAN' limit 1");
        transit = uuid("select id from stock.stock_locations where type = 'CARGO_IN_TRANSIT' limit 1");
        sanjai = uuid("select id from master.products order by sku limit 1");
        tripBerjalan = uuid("select id from trip.trips where status = 'IN_PROGRESS' limit 1");

        when(routeClient.countOutlets(any())).thenReturn(5);
        when(routeClient.getRoutes(anyCollection())).thenReturn(Map.of());
        when(userClient.getUsers(anyCollection())).thenReturn(List.of());
        when(productClient.getProducts(anyCollection())).thenReturn(Map.of(sanjai,
                new ProductClientResponse(sanjai, "SNJ-0001", "Keripik Sanjai", null, 12_000L, "pcs", true, 50)));
        when(salesTripClient.totalsByTrip(any())).thenReturn(TripSalesTotals.empty());
        when(stockClient.getLocation(van)).thenReturn(Optional.of(new StockLocationClientResponse(
                van, StockLocationType.VAN, "Van Sales A", sales, true)));
        when(stockClient.getLocation(gudang)).thenReturn(Optional.of(
                new StockLocationClientResponse(gudang, StockLocationType.WAREHOUSE,
                        "Gudang Utama", null, true)));
        when(stockClient.findTransitLocation()).thenReturn(Optional.of(transit));
        when(stockClient.findOrCreateTitipLocation(any(), any())).thenReturn(transit);
        when(documentNumberClient.next(any())).thenAnswer(inv ->
                inv.getArgument(0) + "-0826-" + String.format("%06d", counter++));
    }

    private int counter = 1;

    @Test
    @DisplayName("seed memasok lokasi CARGO_IN_TRANSIT — tanpa itu cargo tidak bisa dikirim")
    void seedMemasokLokasiTransit() {
        assertThat(transit).isNotNull();
    }

    @Test
    @DisplayName("E1: sales seed sudah punya trip IN_PROGRESS → trip kedua ditolak")
    void tripKeduaUntukSalesYangSamaDitolak() {
        assertThatThrownBy(() -> tripService.create(new CreateTripRequest(rute, sales, van,
                LocalDate.now(), null, null, "Asia/Jakarta"), owner))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("trip lain");
    }

    @Test
    @DisplayName("E2: rute tanpa outlet ditolak")
    void ruteKosongDitolak() {
        when(routeClient.countOutlets(any())).thenReturn(0);

        assertThatThrownBy(() -> tripService.create(new CreateTripRequest(rute, owner, van,
                LocalDate.now(), null, null, "Asia/Jakarta"), owner))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("outlet");
    }

    @Test
    @DisplayName("filter daftar trip dengan parameter NULL tidak meledak di PostgreSQL")
    void filterNullAman() {
        assertThat(tripRepository.search(null, null, PAGE).getContent()).isNotEmpty();
        assertThat(tripRepository.search(sales, TripStatus.IN_PROGRESS, PAGE).getContent())
                .isNotEmpty();
        assertThat(tripRepository.search(owner, TripStatus.CLOSED, PAGE).getContent()).isEmpty();
    }

    @Test
    @DisplayName("muat van menulis packing list utuh dan memindahkan trip ke IN_PROGRESS")
    void muatVanMenulisPackingListDanMengubahStatus() {
        var trip = tripService.create(new CreateTripRequest(rute, owner, van, LocalDate.now(),
                null, null, "Asia/Jakarta"), owner);

        vanLoadingService.create(trip.id(), new CreateVanLoadingRequest(gudang, null,
                List.of(kardus("Kardus A", 100), kardus("Kardus B", 78)), null, "Asia/Jakarta"),
                owner);
        entityManager.flush();

        // Kedua baris kemasan TERSIMPAN apa adanya — agregasi hanya berlaku bagi stok,
        // bukan bagi dokumennya (jebakan #7).
        assertThat(jdbc.queryForObject("""
                select count(*) from trip.trip_van_loading_items i
                join trip.trip_van_loadings l on l.id = i.loading_id
                where l.trip_id = ?
                """, Long.class, trip.id())).isEqualTo(2);
        assertThat(tripRepository.findById(trip.id()).orElseThrow().getStatus())
                .isEqualTo(TripStatus.IN_PROGRESS);
    }

    @Test
    @DisplayName("cargo ber-topupRequestId menggerakkan status permintaan SENDIRI ke FULFILLED")
    void cargoMemenuhiTopup() {
        TopupRequestResponse topup = topupService.create(new CreateTopupRequest(tripBerjalan,
                "Loket Sidempuan", null, List.of(new CreateTopupRequest.Item(sanjai, 50)),
                "Asia/Jakarta"), sales);
        entityManager.flush();
        assertThat(topup.status()).isEqualTo(TopupRequestStatus.PENDING);

        CargoShipmentResponse cargo = cargoService.createShipment(new CreateCargoShipmentRequest(
                tripBerjalan, topup.id(), gudang, "Indah Cargo", null, "Sidempuan", null, null,
                null, null, null, List.of(barisCargo(50)), "Asia/Jakarta"), owner);
        entityManager.flush();

        assertThat(statusTopup(topup.id())).isEqualTo("FULFILLED");
        assertThat(uuidTopupCargo(topup.id())).isEqualTo(cargo.id());
    }

    @Test
    @DisplayName("kirim 50 dari 200 yang diminta → PARTIALLY_FULFILLED")
    void cargoMemenuhiSebagian() {
        TopupRequestResponse topup = topupService.create(new CreateTopupRequest(tripBerjalan,
                null, null, List.of(new CreateTopupRequest.Item(sanjai, 200)), "Asia/Jakarta"),
                sales);
        entityManager.flush();

        cargoService.createShipment(new CreateCargoShipmentRequest(tripBerjalan, topup.id(),
                gudang, "Indah Cargo", null, "Sidempuan", null, null, null, null, null,
                List.of(barisCargo(50)), "Asia/Jakarta"), owner);
        entityManager.flush();

        assertThat(statusTopup(topup.id())).isEqualTo("PARTIALLY_FULFILLED");
    }

    @Test
    @DisplayName("titip sebagian: pickedQty naik di DB, status TETAP OPEN")
    void titipAmbilSebagianTetapOpen() {
        StockTitipResponse titip = titipBaru(40);
        UUID barisTitip = titip.items().getFirst().id();

        var ambil = titipService.pickup(new TitipPickupRequest(titip.id(), null, null,
                List.of(new TitipPickupRequest.Item(barisTitip, 15)), "Asia/Jakarta"), sales);
        entityManager.flush();

        assertThat(ambil.titipStatus()).isEqualTo(StockTitipStatus.OPEN);
        assertThat(titipItemRepository.findById(barisTitip).orElseThrow().getPickedQty())
                .isEqualTo(15);
        assertThat(statusTitip(titip.id())).isEqualTo("OPEN");
    }

    @Test
    @DisplayName("guard service menahan sebelum CHECK (picked_qty <= qty) sempat meledak jadi 500")
    void guardMendahuluiConstraintDatabase() {
        StockTitipResponse titip = titipBaru(40);
        UUID barisTitip = titip.items().getFirst().id();

        assertThatThrownBy(() -> titipService.pickup(new TitipPickupRequest(titip.id(), null,
                null, List.of(new TitipPickupRequest.Item(barisTitip, 41)), "Asia/Jakarta"),
                sales))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("40");

        // Constraint-nya sendiri memang ada dan akan menolak — dibuktikan langsung di DB,
        // supaya jelas bahwa guard service adalah lapis PERTAMA, bukan satu-satunya.
        assertThatThrownBy(() -> jdbc.update(
                "update trip.stock_titip_items set picked_qty = qty + 1 where id = ?", barisTitip))
                .hasMessageContaining("stock_titip_items");
    }

    @Test
    @DisplayName("titip yang belum diambil MASIH terlihat setelah tripnya ditutup")
    void titipBertahanLintasTrip() {
        StockTitipResponse titip = titipBaru(40);
        when(stockClient.totalQtyByLocation(van)).thenReturn(0L);
        tripService.close(tripBerjalan, new CloseTripRequest(0L, null, "Asia/Jakarta"), owner);
        entityManager.flush();

        var terbuka = titipService.list(null, StockTitipStatus.OPEN, PAGE);

        assertThat(terbuka.content()).extracting(StockTitipResponse::id).contains(titip.id());
    }

    @Test
    @DisplayName("rekap biaya per kategori dihitung DATABASE lewat group by, bukan di Java")
    void rekapBiayaDihitungDatabase() {
        expenseService.create(new CreateExpenseRequest(tripBerjalan, ExpenseCategory.FUEL,
                800_000L, null, "Pertamax", "Asia/Jakarta"), sales);
        expenseService.create(new CreateExpenseRequest(tripBerjalan, ExpenseCategory.FUEL,
                200_000L, null, null, "Asia/Jakarta"), sales);
        expenseService.create(new CreateExpenseRequest(tripBerjalan, ExpenseCategory.FOOD,
                400_000L, null, null, "Asia/Jakarta"), sales);
        entityManager.flush();

        var rekap = expenseService.list(tripBerjalan, null, null, null, PAGE).summary();

        assertThat(rekap.byCategory()).containsEntry(ExpenseCategory.FUEL, 1_000_000L)
                .containsEntry(ExpenseCategory.FOOD, 400_000L);
        assertThat(rekap.totalAmount()).isEqualTo(1_400_000L);
        assertThat(expenseRepository.sumByTrip(tripBerjalan)).isEqualTo(1_400_000L);
        // Kategori tanpa biaya sengaja tidak muncul sebagai baris nol.
        assertThat(rekap.byCategory()).hasSize(2);
    }

    @Test
    @DisplayName("filter tanggal biaya berparameter NULL aman, dan batas atasnya eksklusif")
    void filterTanggalBiayaAman() {
        expenseService.create(new CreateExpenseRequest(tripBerjalan, ExpenseCategory.TOLL,
                50_000L, LocalDate.now().atStartOfDay(), null, "Asia/Jakarta"), sales);
        entityManager.flush();

        assertThat(expenseService.list(null, null, null, null, PAGE).summary().totalAmount())
                .isEqualTo(50_000L);
        assertThat(expenseService.list(tripBerjalan, ExpenseCategory.TOLL, LocalDate.now(),
                LocalDate.now(), PAGE).summary().totalAmount()).isEqualTo(50_000L);
        assertThat(expenseService.list(tripBerjalan, ExpenseCategory.FUEL, null, null, PAGE)
                .summary().totalAmount()).isZero();
    }

    @Test
    @DisplayName("tutup trip: van berisi ditolak; van kosong menerbitkan TR-; tutup lagi 422")
    void alurTutupTrip() {
        when(stockClient.totalQtyByLocation(van)).thenReturn(60L);

        assertThatThrownBy(() -> tripService.close(tripBerjalan,
                new CloseTripRequest(0L, null, "Asia/Jakarta"), owner))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("60");

        when(stockClient.totalQtyByLocation(van)).thenReturn(0L);
        var closure = tripService.close(tripBerjalan,
                new CloseTripRequest(12_500_000L, "Setoran terverifikasi", "Asia/Jakarta"), owner);
        entityManager.flush();

        assertThat(closure.docNo()).startsWith("TR-");
        assertThat(jdbc.queryForObject("select status from trip.trips where id = ?", String.class,
                tripBerjalan)).isEqualTo("CLOSED");
        assertThat(jdbc.queryForObject(
                "select count(*) from trip.trip_closures where trip_id = ?", Long.class,
                tripBerjalan)).isEqualTo(1);

        assertThatThrownBy(() -> tripService.close(tripBerjalan,
                new CloseTripRequest(0L, null, "Asia/Jakarta"), owner))
                .isInstanceOf(BusinessException.class)
                .hasFieldOrPropertyWithValue("code", ErrorCode.TRIP_NOT_ACTIVE);
    }

    @Test
    @DisplayName("biaya setelah trip ditutup ditolak — angka setoran yang sudah final tak boleh bergeser")
    void biayaSetelahTutupDitolak() {
        when(stockClient.totalQtyByLocation(van)).thenReturn(0L);
        tripService.close(tripBerjalan, new CloseTripRequest(0L, null, "Asia/Jakarta"), owner);
        entityManager.flush();

        assertThatThrownBy(() -> expenseService.create(new CreateExpenseRequest(tripBerjalan,
                ExpenseCategory.FUEL, 1L, null, null, "Asia/Jakarta"), sales))
                .isInstanceOf(BusinessException.class)
                .hasFieldOrPropertyWithValue("code", ErrorCode.TRIP_NOT_ACTIVE);
    }

    // ── Pembantu ────────────────────────────────────────────────────────────

    private StockTitipResponse titipBaru(int qty) {
        StockTitipResponse titip = titipService.create(new CreateTitipRequest(tripBerjalan, van,
                new CreateTitipRequest.TitipPlace("Rumah Pak Budi, Medan", TitipPlaceKind.OTHER),
                null, "Van penuh",
                List.of(new CreateTitipRequest.Item("Kardus C", PackageType.KARDUS, sanjai,
                        StockCondition.GOOD, qty, null)), "Asia/Jakarta"), sales);
        entityManager.flush();
        return titip;
    }

    private CreateVanLoadingRequest.Item kardus(String label, int qty) {
        return new CreateVanLoadingRequest.Item(label, PackageType.KARDUS, sanjai, qty,
                StockCondition.GOOD, null);
    }

    private CreateCargoShipmentRequest.Item barisCargo(int qty) {
        return new CreateCargoShipmentRequest.Item(null, PackageType.KARDUS, sanjai, qty,
                StockCondition.GOOD, null);
    }

    private UUID uuid(String sql) {
        return jdbc.queryForObject(sql, UUID.class);
    }

    private String statusTopup(UUID id) {
        return jdbc.queryForObject("select status from trip.topup_requests where id = ?",
                String.class, id);
    }

    private UUID uuidTopupCargo(UUID id) {
        return jdbc.queryForObject("select cargo_shipment_id from trip.topup_requests where id = ?",
                UUID.class, id);
    }

    private String statusTitip(UUID id) {
        return jdbc.queryForObject("select status from trip.stock_titips where id = ?",
                String.class, id);
    }
}
