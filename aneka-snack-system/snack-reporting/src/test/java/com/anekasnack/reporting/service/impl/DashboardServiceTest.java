package com.anekasnack.reporting.service.impl;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.master.client.RouteClient;
import com.anekasnack.reporting.model.OwnerDashboardResponse;
import com.anekasnack.reporting.model.WarehouseDashboardResponse;
import com.anekasnack.sales.client.RecentInvoiceSlice;
import com.anekasnack.sales.client.SalesDashboardClient;
import com.anekasnack.sales.client.SalesDaySlice;
import com.anekasnack.sales.client.SalesPerformanceClient;
import com.anekasnack.sales.client.SalesPeriodTotal;
import com.anekasnack.sales.client.SalesTripClient;
import com.anekasnack.sales.client.TopProductSlice;
import com.anekasnack.stock.client.LowStockSlice;
import com.anekasnack.stock.client.MovementCounts;
import com.anekasnack.stock.client.RecentMovementSlice;
import com.anekasnack.stock.client.StockDashboardClient;
import com.anekasnack.trip.client.TripClient;
import com.anekasnack.trip.client.TripPerformanceClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

/**
 * Perakitan dashboard: yang diuji di sini bukan SQL-nya (itu milik modul sumber) melainkan
 * apa yang terjadi setelah angka-angka dari lima modul bertemu — rumus delta, pengurangan
 * kas lintas modul, pengisian hari kosong pada grafik, dan perilaku saat label dari modul
 * master tidak ditemukan.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class DashboardServiceTest {

    private static final Clock JAM_SEMBILAN_WIB =
            Clock.fixed(Instant.parse("2026-08-11T02:30:00Z"), ZoneOffset.UTC);

    private static final UUID KERIPIK = UUID.randomUUID();
    private static final UUID KARAK = UUID.randomUUID();
    private static final UUID OUTLET = UUID.randomUUID();

    @Mock private SalesDashboardClient salesClient;
    @Mock private StockDashboardClient stockClient;
    @Mock private TripClient tripClient;
    @Mock private ProductClient productClient;
    @Mock private OutletClient outletClient;
    /** Hanya dipakai dashboard sales (§14.3) — tak satu pun test di kelas ini menyentuhnya. */
    @Mock private RouteClient routeClient;
    @Mock private TripPerformanceClient tripPerformanceClient;
    @Mock private SalesPerformanceClient salesPerformanceClient;
    @Mock private UserClient userClient;
    /** Hanya dipakai dashboard sales (§14.3) — tak satu pun test di kelas ini menyentuhnya. */
    @Mock private SalesTripClient salesTripClient;

    private DashboardServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new DashboardServiceImpl(salesClient, stockClient, tripClient,
                productClient, outletClient, routeClient, tripPerformanceClient,
                salesPerformanceClient, userClient, salesTripClient, JAM_SEMBILAN_WIB);

        // Baku "semuanya kosong"; tiap test hanya mengisi bagian yang diujinya.
        when(salesClient.totalSalesBetween(any(), any())).thenReturn(SalesPeriodTotal.zero());
        when(salesClient.salesTrendByDay(any(), any(), anyString())).thenReturn(List.of());
        when(salesClient.topProductsBetween(any(), any(), anyInt())).thenReturn(List.of());
        when(salesClient.recentInvoices(anyInt())).thenReturn(List.of());
        when(stockClient.lowStock()).thenReturn(List.of());
        when(stockClient.goodQtyInWarehouseByProduct()).thenReturn(Map.of());
        when(stockClient.recentMovements(anyInt())).thenReturn(List.of());
        when(stockClient.movementCountsBetween(any(), any())).thenReturn(MovementCounts.zero());
        when(productClient.getProducts(any())).thenReturn(Map.of());
        when(productClient.listActiveProducts()).thenReturn(List.of());
        when(outletClient.getOutlets(any())).thenReturn(Map.of());
    }

    // ── Pembanding periode ───────────────────────────────────────────────────

    @Test
    @DisplayName("penjualan naik → arah UP dengan persen dibulatkan satu desimal")
    void penjualanNaikArahUp() {
        stubTotals(28_500_000L, 26_300_000L);

        OwnerDashboardResponse.SalesComparison c = service.owner("month").salesComparison();

        assertThat(c.previousTotalSales()).isEqualTo(26_300_000L);
        assertThat(c.deltaAmount()).isEqualTo(2_200_000L);
        assertThat(c.deltaPercent()).isEqualTo(8.4);
        assertThat(c.direction()).isEqualTo("UP");
    }

    @Test
    @DisplayName("penjualan turun → deltaAmount negatif, bukan nol atau nilai mutlak")
    void penjualanTurunDeltaNegatif() {
        stubTotals(1_140_000L, 1_320_000L);

        OwnerDashboardResponse.SalesComparison c = service.owner("today").salesComparison();

        assertThat(c.deltaAmount()).isEqualTo(-180_000L);
        assertThat(c.deltaPercent()).isEqualTo(-13.6);
        assertThat(c.direction()).isEqualTo("DOWN");
    }

    @Test
    @DisplayName("penjualan sama persis → FLAT, bukan UP")
    void penjualanSamaArahFlat() {
        stubTotals(5_000_000L, 5_000_000L);

        assertThat(service.owner("month").salesComparison().direction()).isEqualTo("FLAT");
    }

    @Test
    @DisplayName("periode pembanding kosong → salesComparison null, bukan pembagian nol")
    void pembandingKosongTidakDikirim() {
        stubTotals(3_000_000L, 0L);

        OwnerDashboardResponse response = service.owner("month");

        assertThat(response.totalSales()).isEqualTo(3_000_000L);
        assertThat(response.salesComparison()).isNull();
    }

    // ── Kas belum disetor ────────────────────────────────────────────────────

    @Test
    @DisplayName("kas belum disetor = diterima − disetor, dua modul berbeda")
    void kasBelumDisetorSelisihDuaModul() {
        when(salesClient.totalCashReceived()).thenReturn(15_000_000L);
        when(tripClient.totalCashDeposited()).thenReturn(2_500_000L);

        assertThat(service.owner("month").totalCashOnHand()).isEqualTo(12_500_000L);
    }

    @Test
    @DisplayName("setoran melebihi penerimaan dilaporkan 0 — angka minus akan ditolak kontrak FE")
    void kasTidakPernahNegatif() {
        when(salesClient.totalCashReceived()).thenReturn(1_000L);
        when(tripClient.totalCashDeposited()).thenReturn(9_000L);

        assertThat(service.owner("month").totalCashOnHand()).isZero();
    }

    @Test
    @DisplayName("belum ada kas tercatat sama sekali → 0, bukan gagal (TECH_DEBT T-2)")
    void tabelKasKosongMenghasilkanNol() {
        when(salesClient.totalCashReceived()).thenReturn(0L);
        when(tripClient.totalCashDeposited()).thenReturn(0L);

        assertThat(service.owner("month").totalCashOnHand()).isZero();
    }

    // ── Grafik tren ──────────────────────────────────────────────────────────

    @Test
    @DisplayName("hari tanpa transaksi tetap muncul sebagai nol, bukan hilang dari grafik")
    void hariKosongDiisiNol() {
        when(salesClient.salesTrendByDay(any(), any(), anyString())).thenReturn(List.of(
                new SalesDaySlice(LocalDate.of(2026, 8, 6), 1_500_000L),
                new SalesDaySlice(LocalDate.of(2026, 8, 11), 2_000_000L)));

        List<OwnerDashboardResponse.TrendPoint> trend = service.owner("today").salesTrend();

        assertThat(trend).hasSize(7);
        assertThat(trend.get(0).date()).isEqualTo(LocalDate.of(2026, 8, 5));
        assertThat(trend.get(0).amount()).isZero();
        assertThat(trend.get(1).amount()).isEqualTo(1_500_000L);
        assertThat(trend.get(6).amount()).isEqualTo(2_000_000L);
    }

    @Test
    @DisplayName("periode year menjumlahkan hari-hari ke batang bulanan")
    void periodeYearDigulungPerBulan() {
        when(salesClient.salesTrendByDay(any(), any(), anyString())).thenReturn(List.of(
                new SalesDaySlice(LocalDate.of(2026, 3, 2), 1_000_000L),
                new SalesDaySlice(LocalDate.of(2026, 3, 28), 2_000_000L),
                new SalesDaySlice(LocalDate.of(2026, 4, 1), 500_000L)));

        List<OwnerDashboardResponse.TrendPoint> trend = service.owner("year").salesTrend();

        assertThat(trend).hasSize(8).allSatisfy(p -> assertThat(p.date().getDayOfMonth()).isEqualTo(1));
        assertThat(trend.get(2).amount()).isEqualTo(3_000_000L); // Maret, dua hari dijumlahkan
        assertThat(trend.get(3).amount()).isEqualTo(500_000L);   // April
        assertThat(trend.get(7).amount()).isZero();              // Agustus, belum ada
    }

    @Test
    @DisplayName("zona yang dikirim ke modul sales adalah WIB, bukan zona server")
    void trenDimintaDalamZonaWib() {
        service.owner("month");

        org.mockito.Mockito.verify(salesClient)
                .salesTrendByDay(any(), any(), org.mockito.ArgumentMatchers.eq("Asia/Jakarta"));
    }

    // ── Pelabelan lintas modul ───────────────────────────────────────────────

    @Test
    @DisplayName("nama produk & outlet diambil batch; invoice walk-in diberi label sendiri")
    void labelDiambilBatchDanWalkInDiberiLabel() {
        when(salesClient.topProductsBetween(any(), any(), anyInt())).thenReturn(List.of(
                new TopProductSlice(KERIPIK, 1_250L, 15_000_000L)));
        when(productClient.getProducts(any())).thenReturn(Map.of(
                KERIPIK, new ProductClientResponse(KERIPIK, "SNK-001", "Keripik Sanjai 100g", null, 12_000L, "pcs", true, 30)));
        when(salesClient.recentInvoices(anyInt())).thenReturn(List.of(
                new RecentInvoiceSlice(UUID.randomUUID(), "IN-0826-000050", OUTLET, 86_000L,
                        LocalDateTime.of(2026, 8, 11, 8, 0), "Asia/Jakarta"),
                new RecentInvoiceSlice(UUID.randomUUID(), "IN-0826-000051", null, 25_000L,
                        LocalDateTime.of(2026, 8, 11, 9, 0), "Asia/Makassar")));
        when(outletClient.getOutlets(any())).thenReturn(Map.of(
                OUTLET, new OutletClientResponse(OUTLET, null, "Toko Sumber Rejeki", null, null, null, null, null, null, "ACTIVE", null, null, 60)));

        OwnerDashboardResponse response = service.owner("month");

        assertThat(response.topProducts()).singleElement()
                .satisfies(p -> assertThat(p.productName()).isEqualTo("Keripik Sanjai 100g"));
        assertThat(response.recentOrders()).extracting(OwnerDashboardResponse.RecentOrder::outletName)
                .containsExactly("Toko Sumber Rejeki", "Walk-in");
        // Zona pembuatan diteruskan APA ADANYA per baris, tidak diseragamkan ke WIB:
        // kartu ini memajang JAM, dan invoice dari WITA harus tampil pada jam yang
        // dilihat sales-nya. Diuji dengan dua zona berbeda supaya "kebetulan lolos
        // karena semuanya Asia/Jakarta" tidak mungkin terjadi.
        assertThat(response.recentOrders()).extracting(OwnerDashboardResponse.RecentOrder::createdTz)
                .containsExactly("Asia/Jakarta", "Asia/Makassar");
    }

    @Test
    @DisplayName("produk yang tak dikenal tidak membuat dashboard gagal — dilabeli '—'")
    void produkTakDikenalTidakMembuatGagal() {
        when(salesClient.topProductsBetween(any(), any(), anyInt())).thenReturn(List.of(
                new TopProductSlice(KERIPIK, 10L, 100_000L)));
        when(productClient.getProducts(any())).thenReturn(Map.of());

        assertThat(service.owner("month").topProducts()).singleElement()
                .satisfies(p -> assertThat(p.productName()).isEqualTo("—"));
    }

    // ── Low stock ────────────────────────────────────────────────────────────

    @Test
    @DisplayName("lowStockCount menyebut SELURUHNYA meski daftarnya dipotong, terurut paling genting")
    void lowStockCountMenyebutSeluruhnya() {
        when(stockClient.lowStock()).thenReturn(List.of(
                new LowStockSlice(UUID.randomUUID(), "Produk A", 80, 100),  // rasio 0,80
                new LowStockSlice(UUID.randomUUID(), "Produk B", 5, 100),   // rasio 0,05
                new LowStockSlice(UUID.randomUUID(), "Produk C", 8, 20),    // rasio 0,40
                new LowStockSlice(UUID.randomUUID(), "Produk D", 3, 10),    // rasio 0,30
                new LowStockSlice(UUID.randomUUID(), "Produk E", 9, 10),    // rasio 0,90
                new LowStockSlice(UUID.randomUUID(), "Produk F", 1, 10)));  // rasio 0,10

        OwnerDashboardResponse response = service.owner("month");

        assertThat(response.lowStockCount()).isEqualTo(6);
        assertThat(response.lowStockItems()).hasSize(5)
                .extracting(OwnerDashboardResponse.LowStockItem::name)
                .containsExactly("Produk B", "Produk F", "Produk D", "Produk C", "Produk A");
    }

    // ── Dashboard gudang ─────────────────────────────────────────────────────

    @Test
    @DisplayName("nilai persediaan = qty gudang × harga dasar; produk tak dikenal dilewati")
    void nilaiPersediaanQtyKaliHarga() {
        when(stockClient.goodQtyInWarehouseByProduct()).thenReturn(Map.of(
                KERIPIK, 100L, KARAK, 50L));
        when(productClient.getProducts(any())).thenReturn(Map.of(
                KERIPIK, new ProductClientResponse(KERIPIK, "SNK-001", "Keripik", null, 12_000L, "pcs", true, 30)));

        // Hanya Keripik yang punya harga: 100 × 12.000. Karak dilewati, bukan ditebak nol
        // harga lalu dilaporkan sebagai produk bernilai — keduanya sama-sama 0 di sini,
        // tapi yang kedua akan salah begitu harga default diperkenalkan.
        assertThat(service.warehouse().totalStockValue()).isEqualTo(1_200_000L);
    }

    @Test
    @DisplayName("pergerakan hari ini dipecah per tipe; tipe tanpa kejadian jadi 0")
    void pergerakanHariIniPerTipe() {
        when(stockClient.movementCountsBetween(any(), any())).thenReturn(new MovementCounts(8, 15, 0));

        WarehouseDashboardResponse.TodayMovements m = service.warehouse().todayMovements();

        assertThat(m.in()).isEqualTo(8);
        assertThat(m.out()).isEqualTo(15);
        assertThat(m.adjustment()).isZero();
    }

    @Test
    @DisplayName("riwayat pergerakan ikut dilabeli nama produk dari modul master")
    void riwayatPergerakanDilabeli() {
        UUID movementId = UUID.randomUUID();
        when(stockClient.recentMovements(anyInt())).thenReturn(List.of(
                new RecentMovementSlice(movementId, KERIPIK, 20, "OUT", "QUOTATION",
                        LocalDateTime.of(2026, 8, 11, 7, 15), "Asia/Makassar")));
        when(productClient.getProducts(any())).thenReturn(Map.of(
                KERIPIK, new ProductClientResponse(KERIPIK, "SNK-001", "Keripik Sanjai", null, 12_000L, "pcs", true, 30)));

        assertThat(service.warehouse().recentMovements()).singleElement().satisfies(m -> {
            assertThat(m.productName()).isEqualTo("Keripik Sanjai");
            assertThat(m.movementType()).isEqualTo("OUT");
            assertThat(m.qty()).isEqualTo(20);
        });
    }

    @Test
    @DisplayName("gudang memakai batas 'hari ini' WIB yang sama dengan dashboard owner")
    void gudangMemakaiBatasHariIniWib() {
        service.warehouse();

        org.mockito.Mockito.verify(stockClient).movementCountsBetween(
                org.mockito.ArgumentMatchers.eq(Instant.parse("2026-08-10T17:00:00Z")),
                org.mockito.ArgumentMatchers.eq(Instant.parse("2026-08-11T02:30:00Z")));
    }

    @Test
    @DisplayName("trip aktif menghitung yang sedang berjalan saja")
    void tripAktifDariClient() {
        when(tripClient.countInProgressTrips()).thenReturn(2L);

        assertThat(service.owner("month").activeTrips()).isEqualTo(2);
    }

    /**
     * Membedakan jendela berjalan dari jendela pembanding lewat ujung ATASNYA: hanya
     * jendela berjalan yang berakhir tepat "sekarang", apa pun periodenya. Membedakan
     * lewat {@code from} akan mengunci helper ini ke satu periode saja.
     */
    private void stubTotals(long current, long previous) {
        when(salesClient.totalSalesBetween(any(), any())).thenAnswer(inv -> {
            Instant to = inv.getArgument(1);
            return to.equals(JAM_SEMBILAN_WIB.instant())
                    ? new SalesPeriodTotal(current, 1L)
                    : new SalesPeriodTotal(previous, 1L);
        });
    }
}
