package com.anekasnack.reporting.service.impl;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.auth.client.UserClientResponse;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.master.client.RouteClient;
import com.anekasnack.master.client.RouteClientResponse;
import com.anekasnack.master.client.RouteOutletClientResponse;
import com.anekasnack.reporting.model.LastCheckInResponse;
import com.anekasnack.reporting.model.MonitorActivityResponse;
import com.anekasnack.reporting.model.MonitorDocumentResponse;
import com.anekasnack.reporting.model.MonitorOutletResponse;
import com.anekasnack.reporting.model.TripMonitorResponse;
import com.anekasnack.reporting.model.TripMonitorSummaryResponse;
import com.anekasnack.reporting.service.TripMonitorService;
import com.anekasnack.sales.client.SalesPerformanceClient;
import com.anekasnack.sales.client.SalesTripClient;
import com.anekasnack.sales.client.TripActivitySlice;
import com.anekasnack.sales.client.TripSalesTotals;
import com.anekasnack.sales.client.VisitDocumentSlice;
import com.anekasnack.stock.client.StockClient;
import com.anekasnack.trip.client.TripClient;
import com.anekasnack.trip.client.TripClientResponse;
import com.anekasnack.trip.client.TripPerformanceClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Perakit monitor trip (API_CONTRACT §14.7, UC-O-18b).
 *
 * <p><b>Seluruh data lintas modul lewat interface {@code -client}</b>, dan modul reporting
 * sendiri tidak memiliki satu pun tabel yang dibaca di sini — aturan yang sama dengan
 * {@code DashboardServiceImpl} dan {@code ForecastServiceImpl}. Sebelas pembacaan dirakit di
 * satu tempat justru membuat aturan berikutnya lebih penting lagi.</p>
 *
 * <p><b>Tidak ada satu pun panggilan client di dalam perulangan.</b> Nama sales, nama rute,
 * dan nama+koordinat outlet diambil SEKALI secara batch lalu dipasangkan di memori; versi
 * per-baris menjadi N+1 lintas modul, hal termahal di arsitektur ini (conventions.md §3.5) —
 * dan layar ini disegarkan berulang kali selama sales di jalan, sehingga biayanya berlipat
 * persis pada saat sistem paling sibuk.</p>
 *
 * <p><b>Ketiga status trip dilayani.</b> Yang membedakan trip {@code PLANNED} hanyalah bahwa
 * pembacaannya menjawab kosong dengan sendirinya — kecuali satu, yang memang dilewati: sisa
 * van tidak ditanyakan bila {@code vanLocationId} masih null (lihat
 * {@link #vanRemaining(TripClientResponse)}).</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TripMonitorServiceImpl implements TripMonitorService {

    /** Tipe dokumen pada lini masa — teks yang sama dengan kontrak §14.7. */
    private static final String DOC_QUOTATION = "QUOTATION";
    private static final String DOC_INVOICE = "INVOICE";
    private static final String DOC_RECEIPT = "RECEIPT";
    private static final String DOC_FOC = "FOC";
    private static final String DOC_SWAP = "SWAP";

    /** Kuitansi yang sudah dibatalkan — lihat {@link #documents}. */
    private static final String RECEIPT_VOID = "VOID";

    private final TripClient tripClient;
    private final TripPerformanceClient tripPerformanceClient;
    private final UserClient userClient;
    private final RouteClient routeClient;
    private final OutletClient outletClient;
    private final SalesTripClient salesTripClient;
    private final SalesPerformanceClient salesPerformanceClient;
    private final StockClient stockClient;

    /**
     * Sumber {@code serverTime}. Disuntik, bukan {@code Instant.now()} langsung, dengan
     * alasan yang sama seperti {@code DashboardServiceImpl}: waktu yang dibaca dari kelas
     * statis membuat perilaku layar bergantung pada kapan dan di mesin mana ia dijalankan.
     */
    private final Clock clock;

    /**
     * {@inheritDoc}
     *
     * <p><b>{@code serverTime} dibaca SEKALI, di awal, dan dipakai seluruh amplop.</b> Umur
     * data — "posisi berumur 12 menit" — diturunkan layar terhadap angka ini, BUKAN terhadap
     * jam browser owner: jam perangkat pembaca bisa meleset berjam-jam tanpa siapa pun
     * menyadarinya, dan yang salah kemudian bukan tampilan jam melainkan KESIMPULAN bahwa
     * seorang sales berhenti bergerak. Membacanya sekali juga yang membuat seluruh isi
     * respons ini mengaku berasal dari satu momen; dua pembacaan waktu di satu perakit sudah
     * cukup untuk membuat dua angka di layar yang sama saling menyalahkan.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public TripMonitorResponse monitor(UUID tripId) {
        Instant serverTime = clock.instant();

        TripClientResponse trip = tripClient.getTrip(tripId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Trip " + tripId + " tidak ditemukan"));

        List<UUID> tripIds = List.of(trip.id());

        // ---- pembacaan lintas modul, seluruhnya SEKALI, seluruhnya di luar perulangan ----
        List<TripActivitySlice> activities = salesTripClient.activitiesByTrip(trip.id());
        List<RouteOutletClientResponse> routeOutlets = trip.routeId() == null
                ? List.of()
                : routeClient.getRouteOutlets(trip.routeId());
        Set<UUID> visitedOutletIds = salesPerformanceClient.visitedOutletIds(tripIds);
        VisitDocumentSlice docs = salesTripClient.visitDocumentsByTrip(trip.id());
        TripSalesTotals uang = salesTripClient.totalsByTrip(trip.id());

        /*
         * SATU pembacaan outlet untuk TIGA kebutuhan: koordinat perhentian rute, nama outlet
         * di lini masa kunjungan, dan nama outlet di lini masa dokumen. Ketiganya memakai
         * himpunan id yang sama, dan memisahkannya menjadi tiga panggilan berarti tiga
         * perjalanan ke modul master untuk satu layar yang disegarkan terus-menerus.
         */
        Map<UUID, OutletClientResponse> outlets = outletClient.getOutlets(
                outletIdsOf(routeOutlets, activities, docs));

        return new TripMonitorResponse(
                trip.id(),
                trip.status(),
                trip.salesUserId(),
                salesName(trip.salesUserId()),
                trip.routeId(),
                routeName(trip.routeId()),
                trip.actualStartAt(),
                trip.actualEndAt(),
                serverTime,
                lastCheckIn(activities, outlets),
                outletsOf(routeOutlets, outlets, visitedOutletIds, firstCheckInByOutlet(activities)),
                activitiesOf(activities, outlets),
                documents(docs, outlets),
                new TripMonitorSummaryResponse(
                        routeOutlets.size(),
                        countVisitedOnRoute(routeOutlets, visitedOutletIds),
                        countOffRoute(routeOutlets, visitedOutletIds),
                        activities.size(),
                        salesPerformanceClient.quotationValueByTrips(tripIds),
                        uang.totalSales(),
                        uang.totalCashCollected() + uang.totalTransferCollected(),
                        uang.totalOutstandingReceivable(),
                        tripPerformanceClient.expenseTotalByTrips(tripIds)
                                .getOrDefault(trip.id(), 0L),
                        vanRemaining(trip),
                        lastActivityAt(activities),
                        lastActivityTz(activities)));
    }

    /**
     * Posisi terakhir yang BERKOORDINAT — entri paling belakang yang lat &amp; lng-nya
     * terisi.
     *
     * <p><b>Diturunkan dari larik yang sudah ada, TANPA query kedua.</b> {@code activities}
     * sudah terurut {@code checkInAt} menaik dan ditetapkan server (lihat
     * {@code SalesTripClient.activitiesByTrip}), jadi menelusurinya dari belakang menjawab
     * pertanyaan yang sama dengan pembacaan tersendiri — hanya tanpa perjalanan kedua ke
     * modul penjualan, dan tanpa kemungkinan kedua jawaban itu berselisih karena diambil pada
     * momen yang berbeda.</p>
     *
     * <p><b>Ia bukan "kunjungan terakhir", dan itu memang bentuk yang benar.</b> Perangkat
     * yang izin lokasinya ditolak tetap boleh check-in (§7.1), sehingga kunjungan paling baru
     * kerap tak bertitik. Memakainya apa adanya membuat peta kosong pada sales yang justru
     * paling aktif. Pasangannya adalah {@code summary.lastActivityAt} — waktu kunjungan
     * terakhir APA PUN — dan layar memakai SELISIH keduanya untuk mengatakan bahwa titik yang
     * dipajang bukan posisi terbaru. Tanpa pasangan itu, peta berbohong tanpa satu pun tanda.</p>
     *
     * <p>{@code null} bila tak satu pun kunjungan berkoordinat. Sengaja bukan objek berisi
     * nol: {@code 0,0} adalah titik yang SAH di tengah Samudra Atlantik, dan peta yang
     * menaruh sales di sana terlihat seperti data yang benar.</p>
     */
    private static LastCheckInResponse lastCheckIn(List<TripActivitySlice> activities,
                                                   Map<UUID, OutletClientResponse> outlets) {
        for (int i = activities.size() - 1; i >= 0; i--) {
            TripActivitySlice a = activities.get(i);
            if (a.latitude() == null || a.longitude() == null) {
                continue;
            }
            return new LastCheckInResponse(
                    a.id(), a.outletId(), outletName(a.outletId(), outlets),
                    a.latitude(), a.longitude(), a.checkInAt(), a.createdTz());
        }
        return null;
    }

    /** Kunjungan terakhir APA PUN — berkoordinat atau tidak; pasangan {@link #lastCheckIn}. */
    private static Instant lastActivityAt(List<TripActivitySlice> activities) {
        return activities.isEmpty()
                ? null
                : activities.get(activities.size() - 1).checkInAt();
    }

    /**
     * Zona kunjungan yang menjadi {@link #lastActivityAt} — dibaca dari entri yang SAMA.
     *
     * <p>Keduanya sengaja diturunkan dari indeks yang sama dan karena itu {@code null}
     * bersamaan: zona tanpa waktu tidak punya arti, dan waktu tanpa zona memaksa layar
     * mencetak WIB tak berlabel di sebelah waktu WITA milik kunjungan lain di trip yang sama.
     * Ia BUKAN zona {@code lastCheckIn} — keduanya boleh menunjuk kunjungan yang berbeda
     * (lihat {@link #lastCheckIn}), dan meminjam zona milik kunjungan lain adalah cara paling
     * halus untuk mencetak jam yang salah.</p>
     */
    private static String lastActivityTz(List<TripActivitySlice> activities) {
        return activities.isEmpty()
                ? null
                : activities.get(activities.size() - 1).createdTz();
    }

    /**
     * Perhentian RUTE, urut {@code sequenceOrder} menaik — rencananya, bukan riwayatnya.
     *
     * <p>Urutannya sudah ditetapkan {@code RouteClient.getRouteOutlets}; tidak diurutkan ulang
     * di sini supaya "perhentian ke-3" berarti hal yang sama di monitor dan di layar rute.</p>
     */
    private static List<MonitorOutletResponse> outletsOf(
            List<RouteOutletClientResponse> routeOutlets,
            Map<UUID, OutletClientResponse> outlets,
            Set<UUID> visitedOutletIds,
            Map<UUID, Instant> firstCheckIn) {
        List<MonitorOutletResponse> hasil = new ArrayList<>(routeOutlets.size());
        for (RouteOutletClientResponse ro : routeOutlets) {
            OutletClientResponse o = outlets.get(ro.outletId());
            hasil.add(new MonitorOutletResponse(
                    ro.outletId(),
                    // Nama dari daftar rute dipakai sebagai cadangan: outlet yang dihapus
                    // setelah rute disusun tetap perhentian yang harus terlihat di peta
                    // rencana, bukan baris tanpa nama.
                    o == null ? ro.outletName() : o.name(),
                    ro.sequenceOrder(),
                    o == null ? null : o.latitude(),
                    o == null ? null : o.longitude(),
                    visitedOutletIds.contains(ro.outletId()),
                    firstCheckIn.get(ro.outletId())));
        }
        return hasil;
    }

    /** Lini masa kunjungan — urutannya sudah ditetapkan server, tidak diurutkan ulang. */
    private static List<MonitorActivityResponse> activitiesOf(
            List<TripActivitySlice> activities, Map<UUID, OutletClientResponse> outlets) {
        return activities.stream()
                .map(a -> new MonitorActivityResponse(
                        a.id(), a.outletId(), outletName(a.outletId(), outlets),
                        a.kind(), a.serviceType(), a.status(),
                        a.checkInAt(), a.completedAt(),
                        a.latitude(), a.longitude(), a.createdTz(),
                        a.photoCount()))
                .toList();
    }

    /**
     * Check-in PERTAMA per outlet — bahan {@code MonitorOutletResponse.visitedAt}.
     *
     * <p>Yang pertama, bukan yang terakhir: pertanyaan monitor adalah "kapan sales sampai di
     * sini", dan kunjungan susulan tidak memundurkan kedatangan yang sudah terjadi. Karena
     * {@code activities} sudah terurut menaik, entri pertama yang ditemui adalah jawabannya —
     * {@code putIfAbsent}, bukan {@code put}.</p>
     */
    private static Map<UUID, Instant> firstCheckInByOutlet(List<TripActivitySlice> activities) {
        Map<UUID, Instant> hasil = new LinkedHashMap<>();
        for (TripActivitySlice a : activities) {
            if (a.outletId() != null) {
                hasil.putIfAbsent(a.outletId(), a.checkInAt());
            }
        }
        return hasil;
    }

    /**
     * |outlet yang dikunjungi ∩ outlet RUTE| — bukan {@code visitedOutletIds.size()}.
     *
     * <p><b>Inilah satu-satunya pecahan di layar ini, dan pembilangnya harus sebangun dengan
     * penyebutnya.</b> {@code visitedOutletIds} memuat outlet DI LUAR rute — sales boleh
     * membuka outlet baru sendiri (UC-S-05) — sehingga memakainya apa adanya membuat pecahan
     * {@code outletsVisited/routeOutletCount} melampaui 1: "9 dari 8", pada sales yang justru
     * bekerja paling banyak. Angkanya tidak akan pernah terlihat sebagai galat, hanya sebagai
     * layar yang tak bisa dipercaya. Peringatan yang sama sudah berdiri di javadoc
     * {@code SalesPerformanceClient.visitedOutletIds}.</p>
     */
    private static int countVisitedOnRoute(List<RouteOutletClientResponse> routeOutlets,
                                           Set<UUID> visitedOutletIds) {
        return (int) routeOutlets.stream()
                .map(RouteOutletClientResponse::outletId)
                .filter(visitedOutletIds::contains)
                .distinct()
                .count();
    }

    /**
     * Outlet yang dilayani tetapi TIDAK ada di rute — dicacah terpisah, TANPA penyebut.
     *
     * <p>Ia sengaja tidak dilipat ke dalam pecahan di atas maupun diberi penyebutnya sendiri:
     * tak ada rencana yang bisa menjadi pembanding, dan pecahan yang dua sisinya berlingkup
     * berbeda tidak bisa diselamatkan oleh label apa pun (pelajaran tab Beranda mobile,
     * 19 Agu 2026).</p>
     */
    private static int countOffRoute(List<RouteOutletClientResponse> routeOutlets,
                                     Set<UUID> visitedOutletIds) {
        Set<UUID> onRoute = routeOutlets.stream()
                .map(RouteOutletClientResponse::outletId)
                .collect(Collectors.toSet());
        return (int) visitedOutletIds.stream().filter(id -> !onRoute.contains(id)).count();
    }

    /**
     * Lini masa dokumen — kelima jenis DIRATAKAN jadi satu larik ber-{@code type}, urut
     * {@code issuedAt} MENURUN.
     *
     * <p><b>{@code amount} berbeda ARTI per tipe</b>, dan pembacanya wajib tahu: slip membawa
     * SUBTOTAL barang yang keluar (pada konsinyasi belum tentu tagihan), kuitansi membawa TOTAL
     * uang yang diterima, FOC membawa nilai INFORMASI barang gratis (§8.4b — bukan pendapatan),
     * dan swap SELALU nol sebab tukar barang memang tidak menggerakkan satu rupiah pun (§11.5).
     * Konsekuensinya mengikat: <b>larik ini tidak boleh dijumlahkan</b>. Angka uang trip sudah
     * dihitung modul sumbernya masing-masing dan berdiri di {@code summary}.</p>
     *
     * <p><b>Tagihan {@code PAID} IKUT; {@code VOID} tidak.</b> Sumbernya
     * {@code VisitDocumentSlice.invoices} — sengaja BUKAN
     * {@code outstandingInvoicesByTrips}, yang hanya memuat yang belum lunas: memakainya
     * membuat sebuah tagihan LENYAP dari lini masa tepat pada saat ia dibayar, persis
     * kejadian yang paling ingin dilihat owner. Yang dibatalkan dibuang di modul sumber,
     * seragam dengan seluruh angka uang di layar ini — daftar yang memuat {@code VOID}
     * sementara totalnya tidak akan membuat keduanya tak pernah cocok.</p>
     *
     * <p><b>Kuitansi {@code VOID} tidak ikut.</b> {@code MonitorDocumentResponse} tidak punya
     * kolom keadaan — bentuknya sudah ditetapkan — sehingga kuitansi batal akan berdiri di lini
     * masa tak terbedakan dari uang yang benar-benar masuk, dan itu lebih buruk daripada
     * absennya: {@code summary.collectedAmount} memang sudah tidak menghitungnya, jadi layar
     * akan memajang penerimaan yang tak pernah dijumlahkan ke totalnya sendiri.</p>
     *
     * <p><b>Dokumen BALANCE tidak ikut</b>, meski ia ada di muatan yang sama: ia tak punya id
     * dokumen maupun nomor ({@code VisitDocumentSlice.BalanceSlice} dikelompokkan per
     * {@code (activityId, quotationId)}), dan barisnya adalah cacah barang, bukan uang.
     * Memaksakannya ke dalam bentuk ini berarti mengarang dua nilai sekaligus.</p>
     *
     * <p>Urutan MENURUN ditetapkan server: monitor dibuka untuk melihat yang barusan terjadi,
     * dan urutan yang lahir di browser bisa berbeda dari urutan yang dipakai layar lain atas
     * data yang sama. {@code nullsLast} menjaga dokumen bertanggal kosong tetap terlihat
     * alih-alih menjatuhkan seluruh pengurutan.</p>
     */
    private static List<MonitorDocumentResponse> documents(
            VisitDocumentSlice docs, Map<UUID, OutletClientResponse> outlets) {
        List<MonitorDocumentResponse> hasil = new ArrayList<>();

        for (VisitDocumentSlice.QuotationSlice q : docs.quotations()) {
            hasil.add(new MonitorDocumentResponse(DOC_QUOTATION, q.id(), q.docNo(),
                    q.activityId(), q.outletId(), outletName(q.outletId(), outlets),
                    q.subtotal(), instant(q.createdAt()), q.createdTz()));
        }
        for (VisitDocumentSlice.InvoiceSlice i : docs.invoices()) {
            hasil.add(new MonitorDocumentResponse(DOC_INVOICE, i.id(), i.docNo(),
                    i.activityId(), i.outletId(), outletName(i.outletId(), outlets),
                    i.totalAmount(), instant(i.issuedAt()), i.createdTz()));
        }
        for (VisitDocumentSlice.ReceiptSlice r : docs.receipts()) {
            if (RECEIPT_VOID.equals(r.status())) {
                continue;
            }
            hasil.add(new MonitorDocumentResponse(DOC_RECEIPT, r.id(), r.docNo(),
                    r.activityId(), r.outletId(), outletName(r.outletId(), outlets),
                    r.totalAmount(), instant(r.receivedAt()), r.createdTz()));
        }
        for (VisitDocumentSlice.FocSlice f : docs.foc()) {
            hasil.add(new MonitorDocumentResponse(DOC_FOC, f.id(), f.docNo(),
                    f.activityId(), f.outletId(), outletName(f.outletId(), outlets),
                    f.totalValue(), instant(f.givenAt()), f.createdTz()));
        }
        for (VisitDocumentSlice.SwapSlice s : docs.swaps()) {
            // docNo null: sales.swaps memang TIDAK punya kolom doc_no (V011 §3.12.4).
            // amount 0: fakta, bukan nilai yang belum terisi — swap tak menyentuh uang.
            hasil.add(new MonitorDocumentResponse(DOC_SWAP, s.id(), null,
                    s.activityId(), s.outletId(), outletName(s.outletId(), outlets),
                    0L, instant(s.createdAt()), s.createdTz()));
        }

        hasil.sort(Comparator.comparing(MonitorDocumentResponse::issuedAt,
                Comparator.nullsLast(Comparator.reverseOrder())));
        return List.copyOf(hasil);
    }

    /**
     * Sisa pcs di van — dan trip yang BELUM punya van tidak menanyakannya sama sekali.
     *
     * <p>{@code vanLocationId} masih null selama trip {@code PLANNED}: vannya baru lahir saat
     * gudang memuatnya. Memanggil {@code StockClient} dengan id null berarti menanyakan saldo
     * lokasi yang tidak ada — perjalanan lintas modul yang jawabannya sudah pasti, pada layar
     * yang disegarkan berulang kali. Nol di sini berarti "belum ada van", bukan "van sudah
     * kosong", dan yang membedakan keduanya bagi pembaca adalah status trip di respons yang
     * sama.</p>
     */
    private long vanRemaining(TripClientResponse trip) {
        return trip.vanLocationId() == null
                ? 0L
                : stockClient.totalQtyByLocation(trip.vanLocationId());
    }

    /**
     * Nama sales — {@code null} bila akunnya sudah tak terbaca.
     *
     * <p>Bukan galat: trip yang dijalani orang yang kemudian keluar tetap trip yang sah, dan
     * menggagalkan seluruh monitor karena satu nama membuat jejak perjalanannya ikut hilang.
     * Layar menyebutnya apa adanya.</p>
     */
    private String salesName(UUID salesUserId) {
        if (salesUserId == null) {
            return null;
        }
        return userClient.getUsers(List.of(salesUserId)).stream()
                .findFirst()
                .map(UserClientResponse::fullName)
                .orElse(null);
    }

    /** Nama rute — {@code null} bila rutenya sudah dihapus setelah trip berjalan. */
    private String routeName(UUID routeId) {
        if (routeId == null) {
            return null;
        }
        RouteClientResponse rute = routeClient.getRoutes(List.of(routeId)).get(routeId);
        return rute == null ? null : rute.name();
    }

    /**
     * Himpunan outlet yang perlu dilabeli — rute, kunjungan, dan dokumen sekaligus.
     *
     * <p>Dikumpulkan lebih dulu supaya pelabelannya cukup SATU panggilan batch. Yang null
     * (walk-in) dibuang di sini, bukan di pemanggilnya: satu null yang lolos menjadi anggota
     * himpunan yang tak pernah cocok dengan outlet mana pun — dan meledak di implementasi
     * {@code Map} versi mana pun yang menolaknya.</p>
     */
    private static Set<UUID> outletIdsOf(List<RouteOutletClientResponse> routeOutlets,
                                         List<TripActivitySlice> activities,
                                         VisitDocumentSlice docs) {
        Set<UUID> ids = new LinkedHashSet<>();
        routeOutlets.forEach(ro -> ids.add(ro.outletId()));
        activities.forEach(a -> ids.add(a.outletId()));
        docs.quotations().forEach(q -> ids.add(q.outletId()));
        docs.invoices().forEach(i -> ids.add(i.outletId()));
        docs.receipts().forEach(r -> ids.add(r.outletId()));
        docs.foc().forEach(f -> ids.add(f.outletId()));
        docs.swaps().forEach(s -> ids.add(s.outletId()));
        ids.remove(null);
        return ids;
    }

    /**
     * Label outlet — {@code null} pada walk-in DAN pada outlet yang sudah dihapus.
     *
     * <p>Keduanya sengaja tidak dibedakan di sini, sebab yang membedakannya sudah ada di
     * respons: walk-in punya {@code outletId} null dan {@code kind = WALK_IN}, sedangkan
     * outlet terhapus tetap membawa id-nya. Menuliskan label pengganti di server akan membuat
     * dua keadaan berbeda tampil sebagai satu kalimat yang sama.</p>
     */
    private static String outletName(UUID outletId, Map<UUID, OutletClientResponse> outlets) {
        if (outletId == null) {
            return null;
        }
        OutletClientResponse o = outlets.get(outletId);
        return o == null ? null : o.name();
    }

    /**
     * Jam dinding UTC → momen yang tak bergantung zona.
     *
     * <p>{@code VisitDocumentSlice} membawa {@code LocalDateTime} apa adanya dari kolom
     * {@code timestamp without time zone} berisi UTC (DB_SCHEMA §1) — bentuk yang menuntut
     * pembacanya tahu perjanjian tak tertulis "angka ini UTC". Respons monitor membawa
     * {@link Instant} supaya browser tidak ikut menebaknya, dan supaya umur data bisa
     * dihitung terhadap {@code serverTime} tanpa satu pun konversi zona di klien.</p>
     */
    private static Instant instant(LocalDateTime utcWallClock) {
        return utcWallClock == null ? null : utcWallClock.toInstant(ZoneOffset.UTC);
    }
}
