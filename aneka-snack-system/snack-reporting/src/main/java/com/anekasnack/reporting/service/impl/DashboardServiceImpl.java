package com.anekasnack.reporting.service.impl;

import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.reporting.model.OwnerDashboardResponse;
import com.anekasnack.reporting.model.WarehouseDashboardResponse;
import com.anekasnack.reporting.service.DashboardService;
import com.anekasnack.sales.client.RecentInvoiceSlice;
import com.anekasnack.sales.client.SalesDashboardClient;
import com.anekasnack.sales.client.SalesDaySlice;
import com.anekasnack.sales.client.SalesPeriodTotal;
import com.anekasnack.sales.client.TopProductSlice;
import com.anekasnack.stock.client.LowStockSlice;
import com.anekasnack.stock.client.MovementCounts;
import com.anekasnack.stock.client.RecentMovementSlice;
import com.anekasnack.stock.client.StockDashboardClient;
import com.anekasnack.trip.client.TripClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Perakit dashboard owner & gudang (API_CONTRACT §14.1–§14.2).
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

    /** Penjualan tanpa outlet memang ada (walk-in) — label, bukan tanda data rusak. */
    private static final String WALK_IN_LABEL = "Walk-in";
    /** Outlet yang sudah dihapus setelah invoice terbit; nomor dokumennya tetap sah. */
    private static final String UNKNOWN_LABEL = "—";

    private final SalesDashboardClient salesClient;
    private final StockDashboardClient stockClient;
    private final TripClient tripClient;
    private final ProductClient productClient;
    private final OutletClient outletClient;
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
                recentOrders());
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
