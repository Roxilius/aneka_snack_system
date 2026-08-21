package com.anekasnack.reporting.service.impl;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.auth.client.UserClientResponse;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.master.client.RouteClient;
import com.anekasnack.master.client.RouteClientResponse;
import com.anekasnack.reporting.model.PerformanceExpenseResponse;
import com.anekasnack.reporting.model.PerformanceFocResponse;
import com.anekasnack.reporting.model.PerformanceInvoiceResponse;
import com.anekasnack.reporting.model.PerformanceTripResponse;
import com.anekasnack.reporting.model.SalesPerformanceDetailResponse;
import com.anekasnack.reporting.model.SalesPerformanceKpiResponse;
import com.anekasnack.reporting.model.SalesPerformanceListResponse;
import com.anekasnack.reporting.model.SalesPerformanceResponse;
import com.anekasnack.reporting.model.SalesPerformanceSummaryResponse;
import com.anekasnack.reporting.service.PerformanceService;
import com.anekasnack.sales.client.PerformanceFocSlice;
import com.anekasnack.sales.client.PerformanceInvoiceSlice;
import com.anekasnack.sales.client.SalesPerformanceClient;
import com.anekasnack.sales.client.SalesPerformanceSlice;
import com.anekasnack.sales.client.SalesTripPerformanceSlice;
import com.anekasnack.trip.client.PerformanceExpenseSlice;
import com.anekasnack.trip.client.PerformanceTripSlice;
import com.anekasnack.trip.client.TripPerformanceClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Perakit layar Performance per Sales (API_CONTRACT §14.5, UC-O-23).
 *
 * <p><b>Tidak ada satu pun panggilan client di dalam perulangan</b> — aturan yang sama
 * dengan {@code DashboardServiceImpl} (conventions.md §3.5). Nama sales, outlet, dan rute
 * diambil sekali secara BATCH lalu dipasangkan di memori; versi per-baris menjadi N+1
 * lintas modul, hal termahal di arsitektur ini. Di layar ini bahayanya berlipat: barisnya
 * sebanyak sales, dan tiap baris membawa daftar trip yang masing-masing punya rute.</p>
 *
 * <p><b>Angka DISTINCT tidak pernah dilipat di sini</b> (K3). {@code outletVisited} per
 * sales dihitung DI DALAM modul sales per grup trip, dan {@code summary.outletVisited}
 * lewat satu panggilan {@code distinctOutletsVisited} atas gabungan seluruh trip.
 * Menjumlahkan kolomnya akan mencacah outlet yang dikunjungi dua sales sebagai dua.</p>
 *
 * <p><b>Batas ketelitian yang perlu diketahui pembaca angkanya:</b> sisi TULIS modul
 * penjualan belum ada (TECH_DEBT T-2), sehingga sebagian besar KPI di sini bernilai Rp 0
 * sampai pencatatan penjualan lapangan bisa dilakukan. Nol di sini berarti "belum ada yang
 * tercatat", bukan "gagal dibaca" — dan angkanya hidup dengan sendirinya begitu jalur
 * tulisnya ada (K4).</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PerformanceServiceImpl implements PerformanceService {

    /**
     * Nama peran apa adanya, String — enum milik modul auth tidak bocor ke sini
     * (javadoc {@code UserClient.listActiveByRole}). Nilainya berasal dari seed V003.
     */
    private static final String SALES_ROLE = "SALES_STAFF";

    /**
     * Ketiga daftar dokumen dipotong 20 baris MASING-MASING. Halaman ini menjelaskan
     * sebuah angka, bukan menggantikan layar invoice/FOC/biaya — dan menariknya utuh
     * berarti satu sales yang sibuk membuat halamannya berhenti bisa dibuka.
     */
    private static final int DOCUMENT_LIMIT = 20;

    /** Dokumen tanpa outlet memang ada (walk-in) — label, bukan tanda data rusak. */
    private static final String WALK_IN_LABEL = "Walk-in";
    /** Outlet/rute yang sudah dihapus setelah dokumennya terbit; dokumennya tetap sah. */
    private static final String UNKNOWN_LABEL = "—";

    private final UserClient userClient;
    private final TripPerformanceClient tripPerformanceClient;
    private final SalesPerformanceClient salesPerformanceClient;
    private final OutletClient outletClient;
    private final RouteClient routeClient;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public SalesPerformanceListResponse listSalesPerformance(String period, LocalDate dateFrom,
                                                             LocalDate dateTo, String sortBy,
                                                             String order) {
        PerformancePeriodRange range = PerformancePeriodRange.of(period, dateFrom, dateTo, clock);

        /*
         * Barisnya ditentukan modul AUTH, bukan oleh siapa yang kebetulan punya trip:
         * seluruh SALES_STAFF aktif menjadi baris, termasuk yang belum pernah berangkat
         * (K7). Kalau daftarnya diturunkan dari trip, sales baru menghilang dari layar
         * penilaian persis selama periode ia paling perlu diperhatikan.
         */
        List<UserClientResponse> sales = userClient.listActiveByRole(SALES_ROLE);
        Set<UUID> salesIds = sales.stream().map(UserClientResponse::id)
                .collect(Collectors.toCollection(HashSet::new));

        /*
         * Grup DIBATASI pada sales yang menjadi baris. Trip milik staf yang sudah keluar
         * memang masih ada di petanya, tapi memasukkannya membuat `summary` bercerita
         * tentang himpunan orang yang berbeda dari `content` — rekap yang tidak pernah bisa
         * dicocokkan dengan barisnya sendiri.
         */
        Map<UUID, Collection<UUID>> tripIdsBySales =
                tripIdsBySales(tripPerformanceClient.salesUserIdByAllTrips(), salesIds);

        Map<UUID, SalesPerformanceSlice> aggregates = salesPerformanceClient
                .aggregateByTripGroups(tripIdsBySales, range.from(), range.to());
        // TANPA rentang, dengan sengaja: piutang adalah SALDO (K6), bukan angka periode.
        // Tagihan bulan lalu yang belum dibayar tetap tanggung jawab sales yang sama.
        Map<UUID, Long> outstanding = salesPerformanceClient.outstandingByTripGroups(tripIdsBySales);
        Map<UUID, Long> expenses = tripPerformanceClient.expenseTotalBySales(range.from(), range.to());
        Map<UUID, Long> tripCounts = tripPerformanceClient.tripCountBySales(range.from(), range.to());

        List<SalesPerformanceResponse> rows = new ArrayList<>(sales.size());
        for (UserClientResponse user : sales) {
            SalesPerformanceSlice agg =
                    aggregates.getOrDefault(user.id(), SalesPerformanceSlice.empty());
            long expenseTotal = expenses.getOrDefault(user.id(), 0L);
            rows.add(new SalesPerformanceResponse(
                    user.id(),
                    user.fullName(),
                    tripCounts.getOrDefault(user.id(), 0L),
                    agg.totalSales(),
                    agg.invoiceCount(),
                    agg.outletVisited(),
                    agg.focValue(),
                    expenseTotal,
                    // BOLEH negatif — biaya yang melebihi penjualan adalah keadaan nyata,
                    // dan itulah baris yang paling perlu terlihat (K12).
                    agg.totalSales() - expenseTotal,
                    agg.avgActivityDurationMinutes(),
                    outstanding.getOrDefault(user.id(), 0L)));
        }

        return new SalesPerformanceListResponse(
                sort(rows, sortBy, order), summarize(rows, tripIdsBySales, range));
    }

    @Override
    @Transactional(readOnly = true)
    public SalesPerformanceDetailResponse salesPerformanceDetail(UUID userId, String period,
                                                                 LocalDate dateFrom,
                                                                 LocalDate dateTo) {
        PerformancePeriodRange range = PerformancePeriodRange.of(period, dateFrom, dateTo, clock);

        /*
         * Identitasnya dicari di daftar sales AKTIF, bukan lewat `UserClient.getUser`:
         * yang itu SENGAJA mengembalikan user ter-soft-delete dan user peran APA PUN, jadi
         * memakainya akan membuka halaman penilaian untuk owner, staf gudang, dan orang
         * yang sudah keluar — masing-masing dengan KPI nol yang terbaca seolah mereka
         * sales yang kebetulan tidak menjual apa-apa.
         */
        UserClientResponse sales = userClient.listActiveByRole(SALES_ROLE).stream()
                .filter(user -> user.id().equals(userId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Sales " + userId + " tidak ditemukan atau tidak aktif"));

        /*
         * SELURUH trip milik sales ini, bukan hanya yang beririsan dengan periode. KPI dan
         * dokumen difilter oleh stempel waktunya SENDIRI di dalam modul sumber; membatasi
         * himpunan trip lebih dulu akan membuang invoice yang tanggalnya jelas-jelas ada di
         * dalam periode hanya karena trip induknya berangkat sebelum jendela dibuka. Ini
         * juga himpunan yang sama dengan yang dipakai daftar (§2.1), sehingga KPI di sini
         * tidak pernah membantah baris yang diklik untuk sampai ke sini.
         */
        Collection<UUID> allTripIds =
                tripIdsBySales(tripPerformanceClient.salesUserIdByAllTrips(), Set.of(userId))
                        .getOrDefault(userId, List.of());
        Map<UUID, Collection<UUID>> group = Map.of(userId, allTripIds);

        SalesPerformanceSlice agg = salesPerformanceClient
                .aggregateByTripGroups(group, range.from(), range.to())
                .getOrDefault(userId, SalesPerformanceSlice.empty());
        /*
         * Dua peta se-perusahaan ditarik untuk mengambil SATU nilai. Itu disengaja: kontrak
         * `TripPerformanceClient` hanya punya bentuk agregat/batch, dan menambah varian
         * per-sales berarti method yang justru mengundang pemanggilan di dalam perulangan
         * — persis yang dilarang §3.5. Petanya sebesar jumlah sales, bukan jumlah dokumen.
         */
        long expenseTotal = tripPerformanceClient.expenseTotalBySales(range.from(), range.to())
                .getOrDefault(userId, 0L);
        long tripCount = tripPerformanceClient.tripCountBySales(range.from(), range.to())
                .getOrDefault(userId, 0L);
        long outstanding = salesPerformanceClient.outstandingByTripGroups(group)
                .getOrDefault(userId, 0L);

        SalesPerformanceKpiResponse kpi = new SalesPerformanceKpiResponse(
                tripCount, agg.totalSales(), agg.invoiceCount(), agg.outletVisited(),
                agg.focValue(), expenseTotal, agg.totalSales() - expenseTotal,
                agg.avgActivityDurationMinutes(), outstanding);

        List<PerformanceInvoiceSlice> invoices = salesPerformanceClient
                .recentInvoices(allTripIds, range.from(), range.to(), DOCUMENT_LIMIT);
        List<PerformanceFocSlice> focs = salesPerformanceClient
                .recentFocTransactions(allTripIds, range.from(), range.to(), DOCUMENT_LIMIT);
        List<PerformanceExpenseSlice> expenseDocs = tripPerformanceClient
                .recentExpensesBySales(userId, range.from(), range.to(), DOCUMENT_LIMIT);

        /*
         * SATU panggilan batch untuk DUA daftar (invoice + FOC), bukan dua: keduanya
         * menunjuk himpunan outlet yang sebagian besar sama, dan memisahkannya cuma
         * menggandakan perjalanan lintas modul.
         */
        Set<UUID> outletIds = new HashSet<>();
        invoices.stream().map(PerformanceInvoiceSlice::outletId).filter(Objects::nonNull)
                .forEach(outletIds::add);
        focs.stream().map(PerformanceFocSlice::outletId).filter(Objects::nonNull)
                .forEach(outletIds::add);
        Map<UUID, OutletClientResponse> outlets = outletClient.getOutlets(outletIds);

        return new SalesPerformanceDetailResponse(
                sales.id(), sales.fullName(), range.periodFrom(), range.periodTo(), kpi,
                trips(userId, range),
                invoices.stream()
                        .map(invoice -> new PerformanceInvoiceResponse(
                                invoice.id(), invoice.docNo(),
                                outletLabel(outlets, invoice.outletId()), invoice.totalAmount(),
                                invoice.paidAmount(), invoice.status(), invoice.issuedAt(),
                                invoice.createdTz()))
                        .toList(),
                focs.stream()
                        .map(foc -> new PerformanceFocResponse(
                                foc.id(), foc.docNo(), outletLabel(outlets, foc.outletId()),
                                foc.reason(), foc.totalValue(), foc.givenAt(), foc.createdTz()))
                        .toList(),
                expenseDocs.stream()
                        .map(expense -> new PerformanceExpenseResponse(
                                expense.id(), expense.docNo(), expense.category(),
                                expense.amount(), expense.spentAt(), expense.createdTz()))
                        .toList());
    }

    /**
     * Daftar trip drill-down. Ketiga sumbernya (rincian trip, agregat penjualan, biaya)
     * diambil BATCH untuk seluruh baris sekaligus — versi per-trip adalah N+1 lintas modul
     * yang baru terasa setelah data lapangan menumpuk.
     *
     * <p>Daftarnya TIDAK dipotong (§2.2): jumlah trip sudah disebut di KPI, dan daftar yang
     * terpotong diam-diam membuat kedua angka itu bertengkar di halaman yang sama.</p>
     */
    private List<PerformanceTripResponse> trips(UUID userId, PerformancePeriodRange range) {
        List<PerformanceTripSlice> slices =
                tripPerformanceClient.tripsBySales(userId, range.from(), range.to());
        if (slices.isEmpty()) {
            return List.of();
        }
        List<UUID> tripIds = slices.stream().map(PerformanceTripSlice::tripId).toList();

        Map<UUID, SalesTripPerformanceSlice> salesByTrip =
                salesPerformanceClient.aggregateByTrips(tripIds, range.from(), range.to());
        Map<UUID, Long> expensesByTrip =
                tripPerformanceClient.expenseTotalByTripsBetween(tripIds, range.from(), range.to());
        Map<UUID, RouteClientResponse> routes = routeClient.getRoutes(
                slices.stream().map(PerformanceTripSlice::routeId).filter(Objects::nonNull)
                        .collect(Collectors.toSet()));

        return slices.stream().map(trip -> {
            SalesTripPerformanceSlice agg =
                    salesByTrip.getOrDefault(trip.tripId(), SalesTripPerformanceSlice.empty());
            long expenseTotal = expensesByTrip.getOrDefault(trip.tripId(), 0L);
            RouteClientResponse route = trip.routeId() == null ? null : routes.get(trip.routeId());
            return new PerformanceTripResponse(
                    trip.tripId(), trip.routeId(), route == null ? UNKNOWN_LABEL : route.name(),
                    trip.status(), trip.plannedStartDate(), trip.actualStartAt(),
                    trip.actualEndAt(), trip.createdTz(), agg.totalSales(), agg.invoiceCount(),
                    expenseTotal, agg.totalSales() - expenseTotal);
        }).toList();
    }

    /**
     * Rekap atas SELURUH baris — dan {@code outletVisited} bukan bagian dari penjumlahan
     * itu.
     *
     * <p>Kolom uang boleh dijumlahkan dari {@code rows} karena {@code rows} MEMANG seluruh
     * sales: daftar ini tidak berpaginasi (K15), jadi "menjumlahkan yang tampil" dan
     * "menjumlahkan semuanya" adalah hal yang sama di sini. Begitu daftarnya kelak
     * dipotong, penjumlahan ini harus pindah ke modul sumbernya — itulah jebakan yang sudah
     * dicatat di {@code ReceivableQueryServiceImpl.listAging}.</p>
     *
     * <p><b>{@code outletVisited} TIDAK PERNAH boleh ikut dijumlahkan.</b> Outlet yang
     * dilayani dua sales adalah SATU outlet yang terlayani; menjumlahkan kolomnya
     * melaporkannya dua kali, dan tidak ada yang terlihat salah sebab angkanya memang cocok
     * dengan baris-baris yang terlihat. Karena itu ia satu panggilan distinct atas gabungan
     * seluruh trip, dijalankan di modul sales (K3).</p>
     *
     * <p><b>{@code avgActivityDurationMinutes} sengaja tidak ada di sini</b> — rata-rata
     * dari rata-rata bukan rata-rata: sales dengan satu kunjungan 90 menit dan sales dengan
     * sepuluh kunjungan 10 menit akan menghasilkan "50 menit" yang tidak menggambarkan satu
     * pun kunjungan yang pernah terjadi. Menghitungnya benar menuntut jumlah kunjungan per
     * sales ikut dikirim, data yang tidak diminta layar mana pun.</p>
     */
    private SalesPerformanceSummaryResponse summarize(List<SalesPerformanceResponse> rows,
                                                      Map<UUID, Collection<UUID>> tripIdsBySales,
                                                      PerformancePeriodRange range) {
        Set<UUID> allTripIds = new HashSet<>();
        tripIdsBySales.values().forEach(allTripIds::addAll);

        long totalSales = 0L;
        long invoiceCount = 0L;
        long focValue = 0L;
        long expenseTotal = 0L;
        long outstanding = 0L;
        for (SalesPerformanceResponse row : rows) {
            totalSales += row.totalSales();
            invoiceCount += row.invoiceCount();
            focValue += row.focValue();
            expenseTotal += row.expenseTotal();
            outstanding += row.outstandingReceivable();
        }

        return new SalesPerformanceSummaryResponse(
                rows.size(), range.periodFrom(), range.periodTo(), totalSales, invoiceCount,
                salesPerformanceClient.distinctOutletsVisited(allTripIds, range.from(), range.to()),
                focValue, expenseTotal, totalSales - expenseTotal, outstanding);
    }

    /**
     * Balikan {@code tripId -> salesUserId} menjadi {@code salesUserId -> tripIds},
     * dibatasi pada sales yang diminta.
     *
     * <p>Package-private &amp; static supaya {@code DashboardServiceImpl} memakai
     * pengelompokan yang SAMA untuk kartu "Sales Teratas" — dua tempat yang mengelompokkan
     * trip dengan aturannya masing-masing akan menghasilkan dua jawaban untuk pertanyaan
     * yang sama, dan yang berbeda justru terpampang berdampingan di layar owner.</p>
     *
     * <p>{@link LinkedHashMap} + {@link ArrayList}: urutan iterasinya tetap, sehingga
     * daftar tripId yang dikirim ke modul sales tidak berubah-ubah antar permintaan —
     * memudahkan membaca log query yang lambat.</p>
     */
    static Map<UUID, Collection<UUID>> tripIdsBySales(Map<UUID, UUID> salesUserIdByTrip,
                                                      Set<UUID> salesUserIds) {
        Map<UUID, Collection<UUID>> grouped = new LinkedHashMap<>();
        for (Map.Entry<UUID, UUID> entry : salesUserIdByTrip.entrySet()) {
            UUID salesUserId = entry.getValue();
            if (salesUserId == null) {
                /*
                 * `trip.trips.sales_user_id` NOT NULL, jadi ini anomali data — bukan
                 * keadaan sah yang boleh didiamkan. Tripnya DILEWATI, artinya penjualan
                 * dan biayanya tidak tercacah pada sales mana pun, dan `summary` akan
                 * lebih kecil dari kenyataan tanpa satu pun tanda di layar. Dicatat, bukan
                 * disembunyikan — pola yang sama dengan anomali kas di
                 * `DashboardServiceImpl.cashOnHand`.
                 */
                log.warn("Trip {} tidak punya sales_user_id — dilewati dari seluruh agregat "
                        + "performance", entry.getKey());
                continue;
            }
            if (!salesUserIds.contains(salesUserId)) {
                continue;
            }
            grouped.computeIfAbsent(salesUserId, key -> new ArrayList<>()).add(entry.getKey());
        }
        return grouped;
    }

    /**
     * Versi tanpa penyaring — SETIAP sales yang punya trip menjadi grup.
     *
     * <p>Dipakai kartu "Sales Teratas" di dashboard owner, yang memang tidak menuntut
     * daftar sales aktif: yang dicari lima nama dengan penjualan tertinggi, dan menyaring
     * lebih dulu berarti dashboard harus ikut memanggil modul auth untuk pertanyaan yang
     * jawabannya sudah ada di angkanya.</p>
     */
    static Map<UUID, Collection<UUID>> tripIdsBySales(Map<UUID, UUID> salesUserIdByTrip) {
        return tripIdsBySales(salesUserIdByTrip, new HashSet<>(salesUserIdByTrip.values()));
    }

    /**
     * Pengurutan atas daftar PENUH, di server.
     *
     * <p>{@code sortBy} maupun {@code order} tak dikenal jatuh ke bakunya
     * ({@code totalSales} menurun), bukan 400 — alasan yang sama dengan
     * {@link PerformancePeriodRange.Period#parse}.</p>
     *
     * <p><b>{@code avgActivityDurationMinutes} null SELALU di urutan paling belakang, apa
     * pun arahnya.</b> Null berarti "belum ada satu pun kunjungan yang selesai"; kalau ia
     * ikut dibalik bersama nilainya, sales yang tidak pernah keluar akan menempati puncak
     * daftar "kunjungan tercepat". Karena itu arahnya dibalik pada NILAI-nya lewat
     * {@link Comparator#nullsLast}, bukan dengan me-{@code reversed()} comparator luarnya.</p>
     *
     * <p>Tidak ada pemecah-seri: {@code sorted()} bersifat STABIL dan
     * {@code listActiveByRole} sudah mengembalikan urutan menurut {@code fullName},
     * sehingga baris yang angkanya seri tetap tampil menurut nama — urutan yang sama pada
     * setiap permintaan.</p>
     */
    private static List<SalesPerformanceResponse> sort(List<SalesPerformanceResponse> rows,
                                                       String sortBy, String order) {
        boolean descending = !"asc".equalsIgnoreCase(order == null ? "" : order.trim());
        return rows.stream().sorted(comparator(sortBy, descending)).toList();
    }

    private static Comparator<SalesPerformanceResponse> comparator(String sortBy,
                                                                   boolean descending) {
        String key = sortBy == null ? "" : sortBy.trim();

        if ("avgActivityDurationMinutes".equals(key)) {
            Comparator<Integer> values =
                    descending ? Comparator.reverseOrder() : Comparator.naturalOrder();
            return Comparator.comparing(SalesPerformanceResponse::avgActivityDurationMinutes,
                    Comparator.nullsLast(values));
        }

        Comparator<SalesPerformanceResponse> ascending = switch (key) {
            case "salesName" -> Comparator.comparing(SalesPerformanceResponse::salesName,
                    String.CASE_INSENSITIVE_ORDER);
            case "tripCount" -> Comparator.comparingLong(SalesPerformanceResponse::tripCount);
            case "invoiceCount" -> Comparator.comparingInt(SalesPerformanceResponse::invoiceCount);
            case "outletVisited" -> Comparator.comparingInt(SalesPerformanceResponse::outletVisited);
            case "focValue" -> Comparator.comparingLong(SalesPerformanceResponse::focValue);
            case "expenseTotal" -> Comparator.comparingLong(SalesPerformanceResponse::expenseTotal);
            case "marginTrip" -> Comparator.comparingLong(SalesPerformanceResponse::marginTrip);
            case "outstandingReceivable" ->
                    Comparator.comparingLong(SalesPerformanceResponse::outstandingReceivable);
            default -> Comparator.comparingLong(SalesPerformanceResponse::totalSales);
        };
        return descending ? ascending.reversed() : ascending;
    }

    private static String outletLabel(Map<UUID, OutletClientResponse> outlets, UUID outletId) {
        if (outletId == null) {
            return WALK_IN_LABEL;
        }
        OutletClientResponse outlet = outlets.get(outletId);
        return outlet == null ? UNKNOWN_LABEL : outlet.name();
    }
}
