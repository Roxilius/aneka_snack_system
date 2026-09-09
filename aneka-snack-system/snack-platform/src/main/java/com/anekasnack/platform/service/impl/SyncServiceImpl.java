package com.anekasnack.platform.service.impl;

import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.master.client.PriceClient;
import com.anekasnack.master.client.PriceCodeItemClientResponse;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.master.client.ProvinceClient;
import com.anekasnack.master.client.RouteClient;
import com.anekasnack.master.client.RouteOutletClientResponse;
import com.anekasnack.platform.model.SyncPullResponse;
import com.anekasnack.platform.service.SyncService;
import com.anekasnack.sales.client.OutletReceivableSlice;
import com.anekasnack.sales.client.OutstandingInvoiceSlice;
import com.anekasnack.sales.client.SalesReceivableClient;
import com.anekasnack.sales.client.SalesTripClient;
import com.anekasnack.sales.client.VisitDocumentSlice;
import com.anekasnack.trip.client.TripClient;
import com.anekasnack.trip.client.TripClientResponse;
import com.anekasnack.trip.client.TripPerformanceClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Perakit {@code GET /sync/pull} (API_CONTRACT §15.1, UC-S-02) — melunasi TECH_DEBT T-3.
 *
 * <p><b>Seluruh data lintas modul lewat interface {@code -client}</b>, tidak satu pun
 * lewat tabel atau view modul lain (PDD §2.4.2) — alasan yang sama dengan
 * {@code DashboardServiceImpl}: perakit yang membaca tabel milik orang lain akan patah
 * begitu modul sumbernya pindah schema atau service.</p>
 *
 * <p><b>Tidak ada satu pun panggilan client di dalam perulangan</b> (conventions.md
 * §3.5). Outlet, harga, invoice, dan piutang masing-masing diambil SEKALI secara batch
 * lalu dipasangkan di memori. Versi per-baris menjadi N+1 lintas modul — dan jalur inilah
 * yang dipanggil setiap kali sebuah ponsel di lapangan menemukan sinyal, bukan sekali per
 * layar yang dibuka.</p>
 *
 * <h2>Kenapa {@code outletsAssigned} adalah GABUNGAN dua himpunan</h2>
 * <p>Outlet di rute trip aktif ∪ outlet yang masih punya tagihan beredar milik sales ini.
 * Gabungan itu bukan kemewahan: kalau sebuah invoice merujuk outlet yang tidak ikut
 * terunduh, layar piutang offline memajang tagihan TANPA NAMA — persis kelas cacat yang
 * membuat pull dirancang agregat, dan persis kelas cacat yang tidak menampilkan galat apa
 * pun. Piutang juga tidak lenyap saat trip berganti: invoice yang terbit tiga trip lalu
 * tetap tanggung jawab sales yang sama.</p>
 *
 * <h2>Batas ketelitian yang perlu diketahui pembacanya</h2>
 * <p>Sisi TULIS modul penjualan belum ada (TECH_DEBT T-2), jadi {@code sales.invoices}
 * praktis hanya berisi data contoh. {@code outstandingInvoices} dan {@code receivables}
 * yang kosong berarti "belum ada yang tercatat", bukan "gagal dibaca" — dan keduanya
 * hidup dengan sendirinya begitu penerbitan invoice mendarat, tanpa ada yang perlu
 * dirancang ulang di sini.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SyncServiceImpl implements SyncService {

    private final ProductClient productClient;
    private final OutletClient outletClient;
    private final PriceClient priceClient;
    private final ProvinceClient provinceClient;
    private final RouteClient routeClient;
    private final TripClient tripClient;
    private final TripPerformanceClient tripPerformanceClient;
    private final SalesTripClient salesTripClient;
    private final SalesReceivableClient salesReceivableClient;

    @Override
    @Transactional(readOnly = true)
    public SyncPullResponse pull(UUID salesUserId) {
        /*
         * syncedAt diambil PALING AWAL, sebelum satu pun pembacaan. Ia mengaku sebagai
         * "potret sejak kapan", jadi mengambilnya di akhir berarti perubahan yang terjadi
         * selama perakitan berlangsung tercakup oleh stempel waktu yang mendahuluinya —
         * dan sinkron delta kelak akan melewatkannya diam-diam.
         */
        LocalDateTime syncedAt = LocalDateTime.now(ZoneOffset.UTC);

        /*
         * "Trip yang sedang dijalani" ditanyakan lewat TripClient.findCurrentForSales —
         * SATU-SATUNYA definisinya di sistem ini (larangan eksplisit TECH_DEBT T-3). Kata
         * "aktif" sudah dipakai dua arti berbeda di TripClient, dan arti ketiga yang
         * lahir di sini akan membuat GET /trips/current dan paket sinkron bercerita
         * tentang trip yang BERBEDA — di layar yang dibuka berdampingan.
         */
        Optional<TripClientResponse> current = tripClient.findCurrentForSales(salesUserId);

        List<UUID> outletsInRoute = current
                .map(trip -> routeClient.getRouteOutlets(trip.routeId()).stream()
                        .map(RouteOutletClientResponse::outletId)
                        .filter(Objects::nonNull)
                        .toList())
                .orElseGet(List::of);

        List<OutstandingInvoiceSlice> invoices =
                salesTripClient.outstandingInvoicesByTrips(myTripIds(salesUserId));

        Set<UUID> outletIds = assignedOutletIds(outletsInRoute, invoices);
        Map<UUID, OutletClientResponse> outletMap = outletClient.getOutlets(outletIds);
        List<OutletClientResponse> outlets = outletIds.stream()
                .map(outletMap::get)
                .filter(Objects::nonNull)
                .toList();

        Set<UUID> productIds = invoices.stream()
                .flatMap(i -> i.items().stream())
                .map(OutstandingInvoiceSlice.Item::productId)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        Map<UUID, ProductClientResponse> productMap = productClient.getProducts(productIds);

        UUID walkInPriceCodeId = priceClient.walkInPriceCodeId().orElse(null);

        return new SyncPullResponse(
                syncedAt,
                products(),
                outlets.stream().map(SyncServiceImpl::toOutletItem).toList(),
                priceCodeItems(outlets, walkInPriceCodeId),
                walkInPriceCodeId,
                provinces(),
                priceCodeOptions(),
                current.map(trip -> new SyncPullResponse.ActiveTripItem(
                        trip.id(), trip.routeId(), outletsInRoute)).orElse(null),
                invoices.stream().map(i -> toInvoiceItem(i, outletMap, productMap)).toList(),
                receivables(outletIds),
                /*
                 * Dokumen kunjungan hanya untuk trip yang SEDANG berjalan — bukan seluruh
                 * trip milik sales seperti `outstandingInvoices` di atas. Piutang menuntut
                 * lingkup sepanjang waktu sebab tagihan lama tetap harus tertagih; riwayat
                 * kunjungan tidak, dan membuka pintunya untuk seluruh trip akan mengirim
                 * seluruh riwayat sales lewat jaringan lapangan pada setiap sinkron.
                 */
                current.map(trip -> toVisitDocuments(salesTripClient.visitDocumentsByTrip(trip.id())))
                        .orElseGet(() -> new SyncPullResponse.VisitDocuments(
                                List.of(), List.of(), List.of(), List.of(), List.of())));
    }

    /**
     * Seluruh trip milik sales ini, SEPANJANG WAKTU — bukan hanya trip yang sedang
     * berjalan.
     *
     * <p>Invoice yang terbit tiga trip lalu dan belum dibayar tetap tanggung jawab sales
     * yang sama; membatasinya pada trip berjalan membuat piutang seseorang menjadi nol
     * setiap kali ia berangkat lagi. Pengelompokan yang sama persis dipakai kartu piutang
     * dashboard sales (§14.3) dan layar Performance owner (§14.5) — tiga jalur baca untuk
     * angka yang sama akan menjawab berbeda begitu salah satunya berubah aturan, dan yang
     * berselisih dibaca oleh dua orang yang saling menagih.</p>
     *
     * <p>{@code salesUserIdByAllTrips} memang memuat SELURUH trip lalu disaring di memori.
     * Itu bentuk kontraknya, dan sengaja tidak ditambah method baru: satu instalasi
     * menjalankan sekitar dua trip per sales per bulan, sehingga tabelnya berukuran
     * ratusan baris — sedangkan kontrak keempat untuk pertanyaan yang sama adalah tempat
     * definisi berikutnya menyimpang.</p>
     */
    private Collection<UUID> myTripIds(UUID salesUserId) {
        return tripPerformanceClient.salesUserIdByAllTrips().entrySet().stream()
                .filter(e -> salesUserId.equals(e.getValue()))
                .map(Map.Entry::getKey)
                .toList();
    }

    /**
     * Outlet di rute trip aktif ∪ outlet yang masih ditagih sales ini.
     *
     * <p>{@code LinkedHashSet}: rute lebih dulu dan menurut urutan kunjungannya, penagihan
     * menyusul. Urutannya bukan kontrak — {@code outletsInRoute} yang memegang urutan
     * perjalanan — tetapi hasil yang stabil membuat dua sinkronisasi atas data yang sama
     * menghasilkan JSON yang sama, sehingga selisih di log bisa dibaca manusia.</p>
     *
     * <p>Invoice WALK-IN ber-{@code outletId} null disaring: ia tagihan yang tidak
     * menunjuk toko mana pun, dan membiarkannya masuk akan melahirkan permintaan outlet
     * ber-id null ke modul master.</p>
     */
    private static Set<UUID> assignedOutletIds(List<UUID> outletsInRoute,
                                               List<OutstandingInvoiceSlice> invoices) {
        Set<UUID> ids = new LinkedHashSet<>(outletsInRoute);
        invoices.stream()
                .map(OutstandingInvoiceSlice::outletId)
                .filter(Objects::nonNull)
                .forEach(ids::add);
        return ids;
    }

    /**
     * Seluruh provinsi aktif — isian WAJIB form outlet baru (UC-S-05).
     *
     * <p>SATU panggilan batch, tanpa penyaring: berbeda dari muatan lain di kelas ini,
     * daftar ini tidak berlingkup sales mana pun. Provinsi adalah data referensi — 38 baris
     * yang sama untuk semua orang — dan menyaringnya per sales tidak punya arti.</p>
     */
    private List<SyncPullResponse.ProvinceItem> provinces() {
        return provinceClient.listActiveProvinces().stream()
                .map(p -> new SyncPullResponse.ProvinceItem(p.id(), p.name()))
                .toList();
    }

    /**
     * Label golongan harga untuk dipilih di form outlet baru — bukan isinya.
     *
     * <p>Berbeda dari {@link #priceCodeItems} yang menyaring ketat berdasarkan outlet yang
     * dikunjungi sales (pagar (a) §15.1): yang ini hanya NAMA, dan menyaringnya per sales
     * berarti sales tak bisa memilih golongan untuk outlet yang belum ada.</p>
     */
    private List<SyncPullResponse.PriceCodeOption> priceCodeOptions() {
        return priceClient.listActivePriceCodes().stream()
                .map(pc -> new SyncPullResponse.PriceCodeOption(pc.id(), pc.code(), pc.name()))
                .toList();
    }

    /** Katalog yang boleh dijual — hanya produk AKTIF (§15.1). */
    private List<SyncPullResponse.ProductItem> products() {
        return productClient.listActiveProducts().stream()
                .map(SyncServiceImpl::toProductItem)
                .toList();
    }

    /**
     * Isi price code yang BENAR-BENAR DIPAKAI outlet yang ikut terkirim — pagar (a) dari
     * tiga pagar §15.1.
     *
     * <p>Dikumpulkan dari outlet yang sudah dirakit, bukan dengan menarik seluruh price
     * code: mengirim semuanya berarti membocorkan struktur harga golongan pelanggan yang
     * tidak satu pun outletnya dikunjungi sales ini. Satu panggilan BATCH untuk seluruh
     * id sekaligus — versi per-outlet adalah N+1 lintas modul.</p>
     *
     * <p>Outlet tanpa price code tidak menyumbang apa-apa di sini dan itu benar: ia
     * memakai {@code basePrice} untuk seluruh produk (§4.6 aturan 3).</p>
     *
     * <p><b>Price code WALK-IN adalah pengecualian yang disengaja</b> (26 Agu 2026): ia ikut
     * walau tak satu pun outlet memakainya. Pagar (a) menahan struktur harga golongan
     * pelanggan yang tak dikunjungi sales ini — dan harga walk-in bukan itu: ia harga yang
     * akan dipakai sales SENDIRI, di depan vannya, kerap di tempat tanpa sinyal. Tanpa
     * dikirim, penjualan di van jatuh ke harga dasar persis ketika ia paling tak bisa
     * bertanya.</p>
     */
    private List<SyncPullResponse.PriceCodeItem> priceCodeItems(
            List<OutletClientResponse> outlets, UUID walkInPriceCodeId) {
        Set<UUID> priceCodeIds = outlets.stream()
                .map(OutletClientResponse::priceCodeId)
                .filter(Objects::nonNull)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        if (walkInPriceCodeId != null) {
            // `Set` — outlet yang kebetulan memakai price code walk-in tidak melahirkan
            // baris ganda, dan baris ganda di sini akan menimpa dirinya sendiri di resolver.
            priceCodeIds.add(walkInPriceCodeId);
        }
        return priceClient.itemsByPriceCodes(priceCodeIds).stream()
                .map(SyncServiceImpl::toPriceCodeItem)
                .toList();
    }

    /**
     * Rekap piutang untuk outlet yang ikut terkirim.
     *
     * <p>Outlet yang LUNAS tidak muncul — daftar PEKERJAAN, bukan daftar entitas (pola
     * yang sama dengan §13.1a). Urutannya mengikuti {@code outletIds} supaya sejajar
     * dengan {@code outletsAssigned}.</p>
     */
    private List<SyncPullResponse.ReceivableItem> receivables(Set<UUID> outletIds) {
        Map<UUID, OutletReceivableSlice> byOutlet =
                salesReceivableClient.summarizeByOutlets(outletIds);
        return outletIds.stream()
                .map(byOutlet::get)
                .filter(Objects::nonNull)
                .map(SyncServiceImpl::toReceivableItem)
                .toList();
    }

    private static SyncPullResponse.ProductItem toProductItem(ProductClientResponse p) {
        return new SyncPullResponse.ProductItem(
                p.id(), p.sku(), p.name(), p.categoryId(), p.basePrice(), p.unit(), p.isActive(), p.lowStockThreshold());
    }

    private static SyncPullResponse.OutletItem toOutletItem(OutletClientResponse o) {
        return new SyncPullResponse.OutletItem(
                o.id(), o.code(), o.name(), o.address(), o.city(),
                o.provinceId(), o.provinceName(), o.latitude(), o.longitude(),
                o.status(), o.priceCodeId(), o.contactPhone());
    }

    private static SyncPullResponse.PriceCodeItem toPriceCodeItem(PriceCodeItemClientResponse i) {
        return new SyncPullResponse.PriceCodeItem(i.priceCodeId(), i.productId(), i.price());
    }

    private static SyncPullResponse.InvoiceItem toInvoiceItem(
            OutstandingInvoiceSlice i,
            Map<UUID, OutletClientResponse> outletMap,
            Map<UUID, ProductClientResponse> productMap) {

        String outletName = i.outletId() == null ? null :
                Optional.ofNullable(outletMap.get(i.outletId()))
                        .map(OutletClientResponse::name)
                        .orElse(null);

        return new SyncPullResponse.InvoiceItem(
                i.id(), i.docNo(), i.tripId(), i.outletId(), outletName,
                i.totalAmount(), i.paidAmount(), i.outstandingAmount(),
                i.status(), i.issuedAt(), i.dueDate(),
                i.items().stream()
                        .map(item -> {
                            String productName = Optional.ofNullable(productMap.get(item.productId()))
                                    .map(ProductClientResponse::name)
                                    .orElse(null);
                            return new SyncPullResponse.InvoiceItem.Item(
                                    item.productId(), productName, item.qty(),
                                    item.unitPrice(), item.subtotal());
                        })
                        .toList(),
                i.createdTz());
    }

    private static SyncPullResponse.ReceivableItem toReceivableItem(OutletReceivableSlice r) {
        return new SyncPullResponse.ReceivableItem(
                r.outletId(), r.outstandingInvoiceCount(), r.outstandingAmount(),
                r.oldestDueDate(), r.status());
    }

    /**
     * Terjemahan slice modul sales ke bentuk wire — satu-satunya tempat keduanya bertemu.
     *
     * <p>Dipetakan satu per satu, bukan dioper apa adanya: bentuk wire adalah kontrak dengan
     * aplikasi, sedangkan slice adalah kontrak antar-modul. Menyatukannya berarti perubahan
     * bentuk internal modul sales diam-diam mengubah muatan yang sudah dipegang perangkat di
     * lapangan.</p>
     */
    private static SyncPullResponse.VisitDocuments toVisitDocuments(VisitDocumentSlice slice) {
        return new SyncPullResponse.VisitDocuments(
                slice.quotations().stream()
                        .map(q -> new SyncPullResponse.VisitQuotation(
                                q.id(), q.docNo(), q.activityId(), q.outletId(), q.tripId(),
                                q.invoiceId(),
                                q.status(), q.isReturned(), q.subtotal(), q.notes(),
                                q.createdAt(), q.createdTz(),
                                q.items().stream()
                                        .map(it -> new SyncPullResponse.VisitLine(
                                                it.productId(), it.qty(), it.unitPrice(),
                                                it.subtotal()))
                                        .toList(),
                                q.photoUrls()))
                        .toList(),
                slice.balances().stream()
                        .map(b -> new SyncPullResponse.VisitBalance(
                                b.activityId(), b.quotationId(), b.notes(), b.createdAt(),
                                b.createdTz(),
                                b.returnItems().stream()
                                        .map(r -> new SyncPullResponse.VisitReturnLine(
                                                r.productId(), r.qtyGood(), r.qtyObbf(),
                                                r.qtySpoiled()))
                                        .toList(),
                                b.photoUrls()))
                        .toList(),
                slice.receipts().stream()
                        .map(r -> new SyncPullResponse.VisitReceipt(
                                r.id(), r.docNo(), r.activityId(), r.outletId(), r.tripId(),
                                r.totalAmount(), r.cashAmount(), r.transferAmount(),
                                r.transferRef(), r.notes(), r.receivedAt(), r.createdTz(),
                                r.status(),
                                r.allocations().stream()
                                        .map(a -> new SyncPullResponse.VisitAllocation(
                                                a.invoiceId(), a.invoiceDocNo(),
                                                a.allocatedAmount()))
                                        .toList(),
                                r.evidenceUrls()))
                        .toList(),
                slice.foc().stream()
                        .map(f -> new SyncPullResponse.VisitFoc(
                                f.id(), f.docNo(), f.activityId(), f.outletId(), f.tripId(),
                                f.isWalkIn(), f.reason(), f.totalValue(), f.notes(),
                                f.givenAt(), f.createdTz(),
                                f.items().stream()
                                        .map(it -> new SyncPullResponse.VisitLine(
                                                it.productId(), it.qty(), it.unitPrice(),
                                                it.subtotal()))
                                        .toList(),
                                f.photoUrls()))
                        .toList(),
                slice.swaps().stream()
                        .map(s -> new SyncPullResponse.VisitSwap(
                                s.id(), s.quotationId(), s.quotationDocNo(), s.activityId(),
                                s.outletId(), s.tripId(), s.notes(), s.createdAt(),
                                s.createdTz(),
                                s.items().stream()
                                        .map(it -> new SyncPullResponse.VisitSwapLine(
                                                it.productId(), it.qty(),
                                                it.returnedCondition()))
                                        .toList(),
                                s.photoUrls()))
                        .toList());
    }
}
