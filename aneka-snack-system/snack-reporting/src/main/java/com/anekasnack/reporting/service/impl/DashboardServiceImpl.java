package com.anekasnack.reporting.service.impl;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.auth.client.UserClientResponse;
import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.master.client.RouteClient;
import com.anekasnack.master.client.RouteClientResponse;
import com.anekasnack.master.client.RouteOutletClientResponse;
import com.anekasnack.reporting.model.OwnerDashboardResponse;
import com.anekasnack.reporting.model.SalesDashboardResponse;
import com.anekasnack.reporting.model.TopSalesResponse;
import com.anekasnack.reporting.model.WarehouseDashboardResponse;
import com.anekasnack.reporting.service.DashboardService;
import com.anekasnack.sales.client.RecentInvoiceSlice;
import com.anekasnack.sales.client.SalesDashboardClient;
import com.anekasnack.sales.client.SalesDaySlice;
import com.anekasnack.sales.client.SalesPerformanceClient;
import com.anekasnack.sales.client.SalesPerformanceSlice;
import com.anekasnack.sales.client.SalesPeriodTotal;
import com.anekasnack.sales.client.SalesTripClient;
import com.anekasnack.sales.client.TopProductSlice;
import com.anekasnack.sales.client.TripSalesTotals;
import com.anekasnack.stock.client.LowStockSlice;
import com.anekasnack.stock.client.MovementCounts;
import com.anekasnack.stock.client.RecentMovementSlice;
import com.anekasnack.stock.client.StockDashboardClient;
import com.anekasnack.trip.client.TripClient;
import com.anekasnack.trip.client.TripClientResponse;
import com.anekasnack.trip.client.TripPerformanceClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Perakit dashboard owner, gudang & sales (API_CONTRACT §14.1–§14.3).
 *
 * <p><b>Seluruh data lintas modul lewat interface {@code -client}, bukan view database</b>
 * — alasan yang sama dengan {@code ForecastServiceImpl}: view mengunci reporting dan
 * modul sumbernya ke satu database, dan sejak 9 Agu 2026 tidak ada lagi view agregat di
 * sistem ini. Reporting sendiri tidak memiliki satu pun tabel yang dijumlahkan di sini.</p>
 *
 * <p><b>Tidak ada satu pun panggilan client di dalam perulangan.</b> Nama produk dan
 * outlet diambil sekali secara batch lalu dipasangkan di memori — versi per-baris menjadi
 * N+1 lintas modul, hal termahal di arsitektur ini (conventions.md §3.5).</p>
 *
 * <p><b>Batas ketelitian yang perlu diketahui pembaca angkanya:</b> sisi TULIS modul
 * penjualan belum ada (TECH_DEBT T-2). {@code sales.receipts} dan {@code trip_closures}
 * masih kosong, sehingga "Kas Belum Disetor" bernilai Rp 0 — itu angka yang BENAR untuk
 * keadaan sekarang (belum ada kas tercatat), bukan kegagalan membaca. Angkanya hidup
 * dengan sendirinya begitu penerimaan pembayaran bisa dicatat.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class DashboardServiceImpl implements DashboardService {

    /**
     * Kartu ringkasan hanya memuat beberapa baris teratas. Sisanya bukan hilang: yang
     * lengkap ada di layar masing-masing, dan {@code lowStockCount} tetap menyebut
     * jumlah SELURUHNYA supaya daftar yang terpotong tidak terbaca sebagai daftar penuh.
     */
    private static final int TOP_PRODUCT_LIMIT = 5;
    private static final int RECENT_ORDER_LIMIT = 5;
    private static final int LOW_STOCK_LIMIT = 5;
    private static final int RECENT_MOVEMENT_LIMIT = 10;
    private static final int TOP_SALES_LIMIT = 5;

    /** Penjualan tanpa outlet memang ada (walk-in) — label, bukan tanda data rusak. */
    private static final String WALK_IN_LABEL = "Walk-in";
    /** Outlet yang sudah dihapus setelah invoice terbit; nomor dokumennya tetap sah. */
    private static final String UNKNOWN_LABEL = "—";

    private final SalesDashboardClient salesClient;
    private final StockDashboardClient stockClient;
    private final TripClient tripClient;
    private final ProductClient productClient;
    private final OutletClient outletClient;
    /**
     * HANYA untuk dashboard sales (§14.3): nama rute trip berjalan dan susunan
     * perhentiannya. Rute tidak pernah muncul di dashboard owner maupun gudang.
     */
    private final RouteClient routeClient;
    /*
     * Ketiganya HANYA untuk kartu "Sales Teratas" (§14.1, UC-O-23 K9). Sengaja memakai
     * client yang SAMA dengan layar Performance alih-alih menambah method agregat di
     * SalesDashboardClient: dua jalur baca untuk angka yang sama akan menjawab berbeda
     * begitu salah satunya berubah aturan — dan yang berbeda justru terpampang di dua
     * layar yang saling menautkan.
     */
    private final TripPerformanceClient tripPerformanceClient;
    private final SalesPerformanceClient salesPerformanceClient;
    private final UserClient userClient;
    /**
     * HANYA untuk dashboard sales (§14.3): tiga angka uang trip berjalan
     * ({@code totalCollected}, {@code cashOnHand}, {@code newDebt}).
     *
     * <p>Sengaja client yang SAMA dengan ringkasan trip (§6.1) alih-alih menambah method
     * agregat baru ke {@link SalesPerformanceClient}: kas yang dibaca sales di ponselnya
     * dan kas yang dihitung saat trip ditutup harus lahir dari satu perhitungan. Dua jalur
     * baca untuk uang yang sama akan berselisih suatu saat, dan selisihnya muncul persis
     * di meja setoran — tempat tak ada satu pun dari keduanya bisa dibuktikan benar.</p>
     */
    private final SalesTripClient salesTripClient;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public OwnerDashboardResponse owner(String period) {
        DashboardPeriodRange range = DashboardPeriodRange.of(period, clock);

        SalesPeriodTotal current = salesClient.totalSalesBetween(range.from(), range.to());
        SalesPeriodTotal previous =
                salesClient.totalSalesBetween(range.previousFrom(), range.previousTo());
        List<LowStockSlice> lowStock = stockClient.lowStock();

        return new OwnerDashboardResponse(
                current.totalAmount(),
                comparison(current.totalAmount(), previous.totalAmount()),
                salesClient.totalOutstandingReceivables(),
                cashOnHand(),
                (int) tripClient.countInProgressTrips(),
                topProducts(range),
                salesTrend(range),
                lowStock.size(),
                lowStockItems(lowStock),
                recentOrders(),
                topSales(range));
    }

    @Override
    @Transactional(readOnly = true)
    public WarehouseDashboardResponse warehouse() {
        // Batas "hari ini" dipinjam dari periode `today` supaya definisi harinya persis
        // sama dengan yang dipakai dashboard owner — termasuk zona WIB-nya.
        DashboardPeriodRange today = DashboardPeriodRange.of("today", clock);

        Map<UUID, Long> warehouseQty = stockClient.goodQtyInWarehouseByProduct();
        List<RecentMovementSlice> movements = stockClient.recentMovements(RECENT_MOVEMENT_LIMIT);
        List<LowStockSlice> lowStock = stockClient.lowStock();

        // Satu panggilan batch untuk dua kebutuhan (harga & nama), bukan dua.
        Set<UUID> productIds = new HashSet<>(warehouseQty.keySet());
        movements.forEach(m -> productIds.add(m.productId()));
        Map<UUID, ProductClientResponse> products = productClient.getProducts(productIds);

        MovementCounts counts = stockClient.movementCountsBetween(today.from(), today.to());

        return new WarehouseDashboardResponse(
                productClient.listActiveProducts().size(),
                totalStockValue(warehouseQty, products),
                new WarehouseDashboardResponse.TodayMovements(
                        counts.in(), counts.out(), counts.adjustment()),
                lowStockItems(lowStock).stream()
                        .map(i -> new WarehouseDashboardResponse.LowStockItem(
                                i.productId(), i.name(), i.qty(), i.threshold()))
                        .toList(),
                recentMovements(movements, products));
    }

    /**
     * Dashboard SALES — POTRET TRIP YANG SEDANG DIJALANI orang itu (§14.3).
     *
     * <p><b>Tanpa {@code ?period=}</b> sejak 19 Agu 2026 (keputusan owner proyek). Seluruh
     * angka di sini berlingkup TRIP, dan pemilih periode di atasnya membuat layar terbaca
     * sebagai laporan; yang paling merusak adalah pecahan "sudah sekian dari sekian outlet
     * rute" — dulu pembilangnya HARI INI dan penyebutnya SEUMUR TRIP, dua lingkup berbeda
     * yang dipajang sebagai satu pecahan, sehingga selalu salah dibaca tanpa satu pun
     * angkanya terlihat keliru.</p>
     *
     * <p><b>Dua lingkup masih hidup berdampingan, dan keduanya disengaja.</b> Angka trip
     * berlingkup trip berjalan; {@code outstandingReceivablesOutlets} TANPA lingkup trip
     * sama sekali — ia SALDO lintas trip, sebab tagihan yang terbit tiga trip lalu tetap
     * tanggung jawab sales yang sama, dan membatasinya membuat piutang seseorang menjadi
     * nol setiap kali ia berangkat lagi. Satu lagi yang berlingkup HARI:
     * {@code outletsVisitedToday}, yang memang menjawab pertanyaan lain.</p>
     *
     * <p><b>Tanpa trip berjalan bukan kesalahan.</b> Sales di antara dua trip mendapat
     * {@code activeTrip} null dan seluruh angka trip 0 — tetapi piutangnya TETAP dihitung.
     * Karena itu piutang dihitung SEBELUM trip dicari, bukan sesudah.</p>
     *
     * <p><b>Trip berjalan boleh berstatus {@code PLANNED}</b> — {@code findCurrentForSales}
     * mengembalikan trip yang belum berangkat sebagai jawaban cadangan. Kartunya tetap
     * tampil (sales perlu tahu ia akan berangkat ke rute mana), hanya {@code currentDay}-nya
     * 0 dan seluruh angkanya nol.</p>
     *
     * <p><b>Muatan van sengaja TIDAK dirakit di sini.</b> Aplikasi membacanya langsung dari
     * modul stok ({@code GET /stock/balances?locationId=}); menariknya ke sini berarti
     * reporting memikul dependensi baru ke stok demi satu kartu, sedangkan modul ini harus
     * tetap bisa dipisah menjadi runtime tersendiri (TECH_DEBT T-16).</p>
     *
     * <p><b>Batas ketelitian yang perlu diketahui pembaca angkanya:</b> sisi TULIS
     * pencatatan penjualan lapangan belum ada (TECH_DEBT T-2). Quotation dan kuitansi
     * lapangan belum bisa dicatat dari aplikasi, sehingga {@code totalSales},
     * {@code totalCollected}, dan {@code cashOnHand} bernilai 0 karena BELUM ADA YANG
     * TERCATAT, bukan karena gagal dibaca — dan layar wajib mengatakannya. Rp 0 telanjang
     * di kartu KPI seorang sales terbaca sebagai penilaian atas dirinya, bukan sebagai data
     * yang belum ada. {@code totalExpense} adalah satu-satunya angka uang yang sudah
     * benar-benar hidup di sini.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public SalesDashboardResponse sales(UUID salesUserId) {
        // TANPA lingkup trip, atas SELURUH trip miliknya: piutang adalah SALDO. Dihitung
        // lebih dulu supaya jelas ia tidak bergantung pada ada tidaknya trip berjalan.
        long outstandingReceivablesOutlets = outstandingReceivablesOf(salesUserId);
        Optional<TripClientResponse> current = tripClient.findCurrentForSales(salesUserId);

        if (current.isEmpty()) {
            // activeTrip null, bukan objek berisi nol: keduanya BEDA arti, dan kartu trip
            // yang tampil dengan rute kosong terbaca sebagai kartu rusak.
            return new SalesDashboardResponse(null, 0L, 0L, 0L, 0L,
                    outstandingReceivablesOutlets, 0L, 0, 0, 0, 0);
        }

        TripClientResponse trip = current.get();
        Collection<UUID> tripIds = List.of(trip.id());

        /*
         * SATU pembacaan untuk tiga angka uang — dan sengaja lewat client yang sama dengan
         * ringkasan trip (§6.1). `newDebt` adalah sisa tagihan invoice yang TERBIT di trip
         * ini, jadi ia BAGIAN dari `outstandingReceivablesOutlets` di atas, bukan angka
         * lepas: yang di atas menjumlahkan seluruh trip miliknya, yang di sini hanya trip
         * berjalan.
         */
        TripSalesTotals uang = salesTripClient.totalsByTrip(trip.id());

        /*
         * Batas "hari ini" dipinjam dari periode `today` dashboard owner — sama seperti
         * warehouse() — supaya definisi harinya (termasuk zona WIB-nya) persis sama di
         * seluruh modul ini, dan tidak ada zona kedua yang dideklarasikan.
         */
        DashboardPeriodRange hariIni = DashboardPeriodRange.of("today", clock);

        RouteProgress rute = routeProgress(trip.routeId(), tripIds);

        return new SalesDashboardResponse(
                activeTrip(trip),
                salesPerformanceClient.quotationValueByTrips(tripIds),
                uang.totalCashCollected() + uang.totalTransferCollected(),
                uang.totalCashCollected(),
                tripPerformanceClient.expenseTotalByTrips(tripIds).getOrDefault(trip.id(), 0L),
                outstandingReceivablesOutlets,
                uang.totalOutstandingReceivable(),
                rute.visited(),
                Math.toIntExact(salesPerformanceClient.distinctOutletsVisited(
                        tripIds, hariIni.from(), hariIni.to())),
                rute.total(),
                rute.toVisit());
    }

    /**
     * Piutang sales: SALDO atas SELURUH trip miliknya, sepanjang waktu.
     *
     * <p>Memakai pengelompokan yang SAMA dengan layar Performance
     * ({@code PerformanceServiceImpl.tripIdsBySales}) dan client yang sama pula — dua jalur
     * baca untuk angka yang sama akan menjawab berbeda begitu salah satunya berubah aturan,
     * dan yang berbeda justru dibaca oleh dua orang yang saling menagih: owner di layar
     * penilaian, dan sales yang bersangkutan di ponselnya.</p>
     *
     * <p>Sengaja BUKAN hanya trip berjalan: invoice yang terbit tiga trip lalu dan belum
     * dibayar tetap tanggung jawab sales yang sama. Membatasinya pada trip berjalan membuat
     * piutang seseorang menjadi nol setiap kali ia berangkat lagi — dan yang berlingkup
     * trip berjalan sudah punya tempatnya sendiri di respons ini ({@code newDebt}).</p>
     */
    private long outstandingReceivablesOf(UUID salesUserId) {
        Map<UUID, Collection<UUID>> tripIdsBySales = PerformanceServiceImpl.tripIdsBySales(
                tripPerformanceClient.salesUserIdByAllTrips(), Set.of(salesUserId));
        return salesPerformanceClient.outstandingByTripGroups(tripIdsBySales)
                .getOrDefault(salesUserId, 0L);
    }

    /**
     * Kemajuan rute trip berjalan: berapa perhentian seluruhnya, berapa yang sudah
     * disinggahi, berapa yang belum.
     *
     * <p><b>Ketiganya lahir dari SATU himpunan, dan invarian
     * {@code visited + toVisit == total} berlaku secara konstruksi</b> — bukan karena
     * kebetulan cocok. Dua jalur hitung untuk dua sisi pecahan yang sama pasti berselisih
     * suatu saat, dan yang terlihat di layar bukan galat melainkan aritmetika yang tidak
     * menutup: "sudah 5, tersisa 8, dari 12" adalah tiga angka yang masing-masing terlihat
     * wajar.</p>
     *
     * <p><b>{@code visited} WAJIB IRISAN dengan rute.</b> Memakai seluruh outlet yang
     * dikunjungi membuat kunjungan ke outlet DI LUAR rute — outlet baru yang dibuka sales
     * sendiri (UC-S-05, yang memang boleh: rute adalah rencana, bukan pagar) — menambah
     * pembilang tanpa satu pun perhentian rute dilayani, dan invarian di atas pecah.
     * Kunjungan di luar rute tetap terlaporkan, tempatnya {@code outletsVisitedToday} yang
     * dipajang sebagai angka POLOS tanpa penyebut.</p>
     *
     * <p>Perhentian di-DEDUP lebih dulu: {@code total} adalah cacah HIMPUNAN outlet, bukan
     * cacah baris perhentian. Rute yang memuat outlet yang sama dua kali akan membuat
     * penyebutnya lebih besar daripada jumlah outlet yang bisa dicoret, dan pecahannya tak
     * pernah bisa penuh.</p>
     *
     * <p>SATU pembacaan rute untuk ketiganya, sengaja BUKAN {@code RouteClient.countOutlets}
     * terpisah: dua pembacaan berarti pembilang dan penyebut bisa datang dari rute yang
     * berbeda bila perhentiannya diubah persis di antara kedua panggilan, dan "tersisa 9
     * dari 8" tidak akan pernah bisa ditelusuri dari log.</p>
     */
    private RouteProgress routeProgress(UUID routeId, Collection<UUID> tripIds) {
        Set<UUID> perhentian = routeClient.getRouteOutlets(routeId).stream()
                .map(RouteOutletClientResponse::outletId)
                .filter(Objects::nonNull)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        if (perhentian.isEmpty()) {
            // Rute kosong seharusnya mustahil (POST /trips menolaknya, §6.1 E2). Kalau toh
            // terjadi, panggilan ke modul sales tidak perlu dilakukan: tak ada yang bisa
            // dicoret, dan ketiga angkanya nol tanpa merusak invariannya.
            return new RouteProgress(0, 0, 0);
        }
        Set<UUID> belum = new LinkedHashSet<>(perhentian);
        belum.removeAll(salesPerformanceClient.visitedOutletIds(tripIds));
        return new RouteProgress(perhentian.size(), perhentian.size() - belum.size(), belum.size());
    }

    /**
     * Tiga sisi kemajuan rute yang WAJIB berasal dari satu perhitungan — record supaya
     * ketiganya mustahil dipanggil terpisah dan menghasilkan angka yang tidak menutup.
     */
    private record RouteProgress(int total, int visited, int toVisit) {
    }

    /**
     * Kartu trip berjalan. Nama rute diambil lewat {@code getRoutes} BATCH meski hanya satu
     * id — kontrak per-satuan untuk rute memang tidak ada, dan menambahnya hanya demi satu
     * pemanggil akan melahirkan method yang menggoda dipakai di dalam perulangan.
     *
     * <p>Rute yang tidak ditemukan dilabeli "—", kartunya tetap tampil: yang ditanyakan
     * sales adalah "saya sedang di trip mana", dan menyembunyikan kartunya karena namanya
     * hilang membuat trip yang jelas-jelas berjalan terbaca sebagai tidak ada.</p>
     */
    private SalesDashboardResponse.ActiveTrip activeTrip(TripClientResponse trip) {
        RouteClientResponse route = routeClient.getRoutes(List.of(trip.routeId()))
                .get(trip.routeId());
        LocalDate today = LocalDate.ofInstant(clock.instant(), DashboardPeriodRange.ZONE);
        Integer totalDays = totalDays(trip);

        return new SalesDashboardResponse.ActiveTrip(
                trip.id(),
                route == null ? UNKNOWN_LABEL : route.name(),
                trip.status(),
                currentDay(trip.plannedStartDate(), today, totalDays),
                totalDays);
    }

    /**
     * Lama RENCANA perjalanan dalam hari, inklusif kedua ujungnya — atau {@code null} bila
     * trip tidak punya tanggal selesai.
     *
     * <p>{@code null}, bukan 0: {@code planned_end_date} memang NULLABLE (V009), dan trip
     * tanpa rencana selesai adalah keadaan sah. 0 hari berarti perjalanan yang tak pernah
     * berjalan — arti yang sama sekali berbeda, dan layar memajang keduanya berbeda pula.</p>
     */
    private static Integer totalDays(TripClientResponse trip) {
        if (trip.plannedEndDate() == null) {
            return null;
        }
        return Math.toIntExact(
                ChronoUnit.DAYS.between(trip.plannedStartDate(), trip.plannedEndDate()) + 1);
    }

    /**
     * Hari ke berapa perjalanan ini berjalan, dihitung terhadap hari ini di WIB.
     *
     * <p><b>0 bila hari ini masih SEBELUM tanggal berangkat</b>, bukan angka negatif dan
     * bukan 1: trip yang baru dijadwalkan besok belum menjalani hari pertamanya, dan
     * "hari 1 dari 5" pada trip yang belum berangkat menyuruh sales bekerja hari itu juga.
     * Skema boundary sengaja menerima 0 karena pagi hari keberangkatan justru saat layar
     * ini paling sering dibuka.</p>
     *
     * <p><b>Dijepit di {@code totalDays}</b> bila lama rencananya diketahui: trip yang
     * molor tiga hari akan berbunyi "hari 8 dari 5", dan angka yang melampaui pembaginya
     * terbaca sebagai hitungan yang rusak. Yang melampaui rencana memang perlu diketahui,
     * tapi tempatnya bukan di kartu ini — statusnya yang mengatakan trip masih berjalan.</p>
     */
    private static int currentDay(LocalDate plannedStart, LocalDate today, Integer totalDays) {
        if (today.isBefore(plannedStart)) {
            return 0;
        }
        int day = Math.toIntExact(ChronoUnit.DAYS.between(plannedStart, today) + 1);
        return totalDays == null ? day : Math.min(day, totalDays);
    }

    /**
     * Kas yang masih di tangan sales: yang diterima dikurangi yang sudah disetor. Dua
     * modul berbeda, dijumlahkan di sini karena tidak satu pun dari keduanya boleh tahu
     * tabel milik yang lain.
     *
     * <p>Dijaga tidak negatif: setoran yang tercatat melebihi penerimaan adalah anomali
     * data, dan angka minus akan ditolak kontrak frontend sehingga SELURUH dashboard
     * gagal muat demi satu kartu. Anomalinya dicatat ke log, bukan disembunyikan.</p>
     */
    private long cashOnHand() {
        long received = salesClient.totalCashReceived();
        long deposited = tripClient.totalCashDeposited();
        if (deposited > received) {
            log.warn("Kas disetor ({}) melebihi kas diterima ({}) — dilaporkan 0",
                    deposited, received);
            return 0L;
        }
        return received - deposited;
    }

    /**
     * Pembanding periode. Null bila periode sebelumnya tidak punya penjualan sama sekali:
     * "vs bulan lalu" tidak bermakna saat bulan lalu kosong, dan persennya menjadi
     * pembagian nol. Layar sudah menyembunyikan chip-nya saat null.
     */
    private OwnerDashboardResponse.SalesComparison comparison(long current, long previous) {
        if (previous <= 0) {
            return null;
        }
        long delta = current - previous;
        // Dibulatkan satu desimal DI SINI: frontend hanya memformat, dan membiarkan
        // pembulatan terjadi di layar membuat angka dashboard berbeda dari angka laporan.
        double percent = Math.round((double) delta / previous * 1000d) / 10d;
        String direction = delta > 0 ? "UP" : delta < 0 ? "DOWN" : "FLAT";
        return new OwnerDashboardResponse.SalesComparison(previous, delta, percent, direction);
    }

    private List<OwnerDashboardResponse.TopProduct> topProducts(DashboardPeriodRange range) {
        List<TopProductSlice> rows =
                salesClient.topProductsBetween(range.from(), range.to(), TOP_PRODUCT_LIMIT);
        Map<UUID, ProductClientResponse> products = productClient.getProducts(
                rows.stream().map(TopProductSlice::productId).toList());
        return rows.stream()
                .map(r -> new OwnerDashboardResponse.TopProduct(
                        r.productId(), nameOf(products, r.productId()),
                        r.totalQty(), r.totalRevenue()))
                .toList();
    }

    /**
     * Grafik tren. Hari (atau bulan) tanpa transaksi diisi nol — query hanya membalas
     * yang ada isinya, dan grafik yang melompati hari sepi menggambarkan garis yang tidak
     * pernah terjadi.
     */
    private List<OwnerDashboardResponse.TrendPoint> salesTrend(DashboardPeriodRange range) {
        List<SalesDaySlice> days = salesClient.salesTrendByDay(
                range.trendFrom(), range.trendTo(), DashboardPeriodRange.ZONE.getId());

        Map<LocalDate, Long> byBucket = new LinkedHashMap<>();
        range.trendBuckets().forEach(b -> byBucket.put(b, 0L));
        for (SalesDaySlice day : days) {
            LocalDate bucket = range.bucketOf(day.date());
            // Batang di luar jendela TIDAK boleh disisipkan: LinkedHashMap menaruh kunci
            // baru di URUTAN AKHIR, jadi satu baris nyasar membuat grafik melompat mundur
            // di ujung kanannya (terlihat 11 Agu 2026, saat batas periode masih meleset
            // 7 jam). Dengan batas yang benar ini mustahil — kalau toh terjadi, ia bug di
            // batasnya, dan log-nya yang harus dibaca, bukan grafiknya yang dipercaya.
            if (!byBucket.containsKey(bucket)) {
                log.warn("Penjualan {} di luar jendela tren {}..{} — diabaikan",
                        day.date(), range.trendFrom(), range.trendTo());
                continue;
            }
            // merge, bukan put: pada periode `year` banyak hari jatuh ke bulan yang sama.
            byBucket.merge(bucket, day.amount(), Long::sum);
        }
        return byBucket.entrySet().stream()
                .map(e -> new OwnerDashboardResponse.TrendPoint(e.getKey(), e.getValue()))
                .toList();
    }

    /**
     * Yang paling genting dulu, lalu dipotong. Diurut menurut RASIO terhadap ambangnya,
     * bukan qty mentah: produk bersisa 5 dari ambang 10 lebih aman daripada yang bersisa
     * 8 dari ambang 100, dan urutan menurut qty akan menaruh keduanya terbalik.
     */
    private List<OwnerDashboardResponse.LowStockItem> lowStockItems(List<LowStockSlice> lowStock) {
        return lowStock.stream()
                .sorted(Comparator.comparingDouble(DashboardServiceImpl::urgency))
                .limit(LOW_STOCK_LIMIT)
                .map(i -> new OwnerDashboardResponse.LowStockItem(
                        i.productId(), i.name(), i.qty(), i.threshold()))
                .toList();
    }

    private static double urgency(LowStockSlice item) {
        // Ambang 0 seharusnya tidak pernah masuk daftar low-stock; kalau toh lolos,
        // perlakukan sebagai paling genting daripada melempar ArithmeticException.
        return item.threshold() <= 0 ? 0d : (double) item.qty() / item.threshold();
    }

    private List<OwnerDashboardResponse.RecentOrder> recentOrders() {
        List<RecentInvoiceSlice> rows = salesClient.recentInvoices(RECENT_ORDER_LIMIT);
        Map<UUID, OutletClientResponse> outlets = outletClient.getOutlets(
                rows.stream().map(RecentInvoiceSlice::outletId).filter(java.util.Objects::nonNull)
                        .collect(Collectors.toSet()));
        return rows.stream()
                .map(r -> new OwnerDashboardResponse.RecentOrder(
                        r.id(), r.docNo(), outletLabel(outlets, r.outletId()),
                        r.totalAmount(), r.issuedAt(), r.createdTz()))
                .toList();
    }

    /**
     * Kartu "Sales Teratas" — lima batang tertinggi pada periode dashboard.
     *
     * <p><b>Hanya sales dengan penjualan di atas nol.</b> Batang setinggi nol bukan "sales
     * teratas": pada bulan yang sepi, kartu ini akan menampilkan lima nama yang tak satu
     * pun menjual apa-apa, dan grafiknya terbaca sebagai peringkat padahal urutannya
     * sembarang. Kartu KOSONG lebih jujur — layar yang menjelaskan sebabnya.</p>
     *
     * <p>Diurutkan dan dipotong DI SINI, bukan di modul sales: agregatnya sudah berbentuk
     * peta per-sales (belasan baris), dan menambah varian "top-N" ke
     * {@code SalesPerformanceClient} berarti aturan "hanya yang di atas nol" hidup di dua
     * tempat.</p>
     *
     * <p>Nama diambil {@code getUsers} BATCH — dan sengaja bukan
     * {@code listActiveByRole}: sales yang sudah keluar TETAP boleh muncul di sini bila
     * penjualannya memang tertinggi periode itu. Kartu ini melaporkan apa yang TERJADI,
     * bukan siapa yang masih bekerja; membuangnya akan membuat total dashboard tidak cocok
     * dengan batang-batangnya. Nama yang tak ditemukan dilabeli "—", barisnya tetap ada.</p>
     */
    private List<TopSalesResponse> topSales(DashboardPeriodRange range) {
        Map<UUID, Collection<UUID>> tripIdsBySales = PerformanceServiceImpl.tripIdsBySales(
                tripPerformanceClient.salesUserIdByAllTrips());
        Map<UUID, SalesPerformanceSlice> aggregates = salesPerformanceClient
                .aggregateByTripGroups(tripIdsBySales, range.from(), range.to());

        List<Map.Entry<UUID, SalesPerformanceSlice>> top = aggregates.entrySet().stream()
                .filter(entry -> entry.getValue().totalSales() > 0)
                .sorted(Comparator.comparingLong(
                        (Map.Entry<UUID, SalesPerformanceSlice> entry) ->
                                entry.getValue().totalSales()).reversed())
                .limit(TOP_SALES_LIMIT)
                .toList();
        if (top.isEmpty()) {
            return List.of();
        }

        Map<UUID, String> names = userClient.getUsers(top.stream().map(Map.Entry::getKey).toList())
                .stream()
                .collect(Collectors.toMap(UserClientResponse::id, UserClientResponse::fullName));

        return top.stream()
                .map(entry -> new TopSalesResponse(entry.getKey(),
                        names.getOrDefault(entry.getKey(), UNKNOWN_LABEL),
                        entry.getValue().totalSales()))
                .toList();
    }

    private List<WarehouseDashboardResponse.RecentMovement> recentMovements(
            List<RecentMovementSlice> movements, Map<UUID, ProductClientResponse> products) {
        return movements.stream()
                .map(m -> new WarehouseDashboardResponse.RecentMovement(
                        m.id(), m.productId(), nameOf(products, m.productId()), m.qty(),
                        m.movementType(), m.refType(), m.createdAt(), m.createdTz()))
                .toList();
    }

    /**
     * Nilai persediaan gudang = qty × harga dasar, dijumlahkan di sini karena qty milik
     * modul stok dan harga milik modul master — tidak ada satu pun tempat di database
     * yang boleh mempertemukan keduanya.
     *
     * <p>Produk yang tidak dikenal (mis. sudah dihapus tapi saldonya tertinggal)
     * dilewati: menganggap harganya nol lebih jujur daripada menebak, dan nilai yang
     * kurang lebih baik daripada nilai yang dikarang.</p>
     */
    private static long totalStockValue(Map<UUID, Long> qtyByProduct,
                                        Map<UUID, ProductClientResponse> products) {
        long total = 0L;
        for (Map.Entry<UUID, Long> entry : qtyByProduct.entrySet()) {
            ProductClientResponse product = products.get(entry.getKey());
            if (product != null) {
                total += entry.getValue() * product.basePrice();
            }
        }
        return total;
    }

    private static String nameOf(Map<UUID, ProductClientResponse> products, UUID productId) {
        ProductClientResponse product = products.get(productId);
        return product == null ? UNKNOWN_LABEL : product.name();
    }

    private static String outletLabel(Map<UUID, OutletClientResponse> outlets, UUID outletId) {
        if (outletId == null) {
            return WALK_IN_LABEL;
        }
        OutletClientResponse outlet = outlets.get(outletId);
        return outlet == null ? UNKNOWN_LABEL : outlet.name();
    }
}
