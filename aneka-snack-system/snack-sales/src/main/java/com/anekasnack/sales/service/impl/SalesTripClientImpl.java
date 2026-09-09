package com.anekasnack.sales.service.impl;

import com.anekasnack.sales.client.OutstandingInvoiceSlice;
import com.anekasnack.sales.client.SalesTripClient;
import com.anekasnack.sales.client.TripActivitySlice;
import com.anekasnack.sales.client.TripSalesTotals;
import com.anekasnack.sales.client.VisitDocumentSlice;
import com.anekasnack.sales.entity.InvoiceItem;
import com.anekasnack.sales.repository.ActivityRepository;
import com.anekasnack.sales.repository.InvoiceItemRepository;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.OutstandingInvoiceRow;
import com.anekasnack.sales.repository.ReceiptRepository;
import com.anekasnack.sales.repository.TripInvoiceTotals;
import com.anekasnack.sales.repository.TripReceiptTotals;
import com.anekasnack.sales.service.support.VisitDocumentAssembler;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Implementasi {@link SalesTripClient} — agregat penjualan per trip.
 *
 * <p>Dua query, bukan satu join: invoice dan receipt adalah dua tabel yang tidak punya
 * hubungan satu-ke-satu (satu receipt boleh melunasi beberapa invoice, §8.5), sehingga
 * menggabungkannya dalam satu {@code join} melipatgandakan baris dan membuat kedua
 * jumlahnya ikut berlipat. Kesalahan seperti itu tidak memunculkan galat — hanya angka
 * yang terlalu besar.</p>
 */
@Service
@RequiredArgsConstructor
public class SalesTripClientImpl implements SalesTripClient {

    private final InvoiceRepository invoiceRepository;
    private final ReceiptRepository receiptRepository;
    /*
     * HANYA untuk outstandingInvoicesByTrips (§15.1): baris item invoice.
     * Agregat per-trip di atas tidak menyentuh ini — ia memang tidak butuh nama apa pun.
     */
    private final InvoiceItemRepository invoiceItemRepository;

    /**
     * HANYA untuk {@link #activitiesByTrip} (UC-O-18b) — jejak kunjungan monitor trip.
     * Agregat uang di kelas ini tidak menyentuhnya: kunjungan bukan dokumen penjualan.
     */
    private final ActivityRepository activityRepository;

    /**
     * Perakit muatan {@code visitDocumentsByTrip} (§15.1) — DIPISAH 24 Agu 2026.
     *
     * <p>Sepuluh repository dulu berdiri di kelas ini demi satu method itu, dan tak satu pun
     * disentuh oleh agregat per-trip di atasnya. Setiap dokumen baru menambah field pada kelas
     * yang method utamanya tak pernah membacanya — dan pembaca berikutnya harus membuktikan
     * sendiri bahwa {@code totalsByTrips} memang tidak diam-diam menyentuh tabel slip.</p>
     */
    private final VisitDocumentAssembler visitDocumentAssembler;

    @Override
    @Transactional(readOnly = true)
    public TripSalesTotals totalsByTrip(UUID tripId) {
        return totalsByTrips(List.of(tripId)).getOrDefault(tripId, TripSalesTotals.empty());
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, TripSalesTotals> totalsByTrips(Collection<UUID> tripIds) {
        if (tripIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, TripInvoiceTotals> invoices = invoiceRepository.sumByTrips(tripIds).stream()
                .collect(Collectors.toMap(TripInvoiceTotals::tripId, t -> t));
        Map<UUID, TripReceiptTotals> receipts = receiptRepository.sumByTrips(tripIds).stream()
                .collect(Collectors.toMap(TripReceiptTotals::tripId, t -> t));

        // Hanya trip yang PUNYA dokumen yang masuk hasil — trip tanpa apa pun sengaja
        // absen, dan pemanggil memakai TripSalesTotals.empty(). Membedakan "belum ada
        // dokumen" dari "semuanya nol" tidak berguna bagi layar, tetapi absen membuat
        // ukuran hasil sejalan dengan pola client batch lain di repo ini.
        Map<UUID, TripSalesTotals> hasil = new LinkedHashMap<>();
        Set<UUID> berdokumen = Stream.concat(invoices.keySet().stream(), receipts.keySet().stream())
                .collect(Collectors.toCollection(java.util.LinkedHashSet::new));
        for (UUID tripId : berdokumen) {
            TripInvoiceTotals inv = invoices.get(tripId);
            TripReceiptTotals rcp = receipts.get(tripId);
            hasil.put(tripId, new TripSalesTotals(
                    inv == null ? 0L : inv.totalSales(),
                    rcp == null ? 0L : rcp.cashAmount(),
                    rcp == null ? 0L : rcp.transferAmount(),
                    inv == null ? 0L : inv.outstanding()));
        }
        return hasil;
    }

    /**
     * Invoice beredar BESERTA barisnya, untuk paket {@code /sync/pull} (§15.1).
     *
     * <p>Penyaring, urutan, dan perhitungan sisanya seluruhnya di query. Yang dikerjakan
     * di sini hanya menerjemahkan {@code InvoiceStatus} menjadi String (enum modul impl
     * tidak boleh menyeberang kontrak, PDD §2.4.1).</p>
     *
     * <p><b>Pelabelan nama (outlet, produk) sengaja TIDAK dikerjakan di sini.</b>
     * Keduanya adalah entitas milik modul master. Mengerjakannya di sini berarti kelas ini
     * harus memanggil {@code OutletClient}, yang akan melahirkan dependency melingkar
     * ({@code SalesTripClientImpl → OutletClient → TripClient → SalesTripClient}).
     * Pemanggil yang sudah punya akses ke {@code OutletClient} (seperti SyncService)
     * yang bertanggung jawab melabeli nama.</p>
     *
     * <p>Koleksi kosong dijawab lebih awal: {@code in ()} bukan SQL yang sah, dan sales
     * yang sedang tidak menjalani trip mana pun adalah keadaan NORMAL — bukan kekeliruan
     * pemanggil yang layak melempar.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public List<OutstandingInvoiceSlice> outstandingInvoicesByTrips(Collection<UUID> tripIds) {
        if (tripIds == null || tripIds.isEmpty()) {
            return List.of();
        }
        List<OutstandingInvoiceRow> rows = invoiceRepository.findOutstandingByTripIds(tripIds);
        if (rows.isEmpty()) {
            return List.of();
        }

        Map<UUID, List<OutstandingInvoiceSlice.Item>> itemsByInvoice =
                itemsByInvoice(rows.stream().map(OutstandingInvoiceRow::id).toList());

        return rows.stream()
                .map(row -> new OutstandingInvoiceSlice(
                        row.id(), row.docNo(), row.tripId(), row.outletId(),
                        row.totalAmount(), row.paidAmount(), row.outstandingAmount(),
                        row.status().name(), row.issuedAt(), row.dueDate(),
                        itemsByInvoice.getOrDefault(row.id(), List.of()),
                        row.createdTz()))
                .toList();
    }

    /**
     * Baris seluruh invoice sekaligus, dikelompokkan menurut invoice-nya.
     *
     * <p>{@code item.getInvoice().getId()} SENGAJA tanpa {@code join fetch}: pada proxy
     * malas Hibernate, membaca identifier saja tidak menginisialisasi proxy dan karena itu
     * tidak melahirkan query kedua per baris.</p>
     */
    private Map<UUID, List<OutstandingInvoiceSlice.Item>> itemsByInvoice(List<UUID> invoiceIds) {
        List<InvoiceItem> items = invoiceItemRepository.findByInvoiceIdIn(invoiceIds);
        if (items.isEmpty()) {
            return Map.of();
        }

        Map<UUID, List<OutstandingInvoiceSlice.Item>> hasil = new LinkedHashMap<>();
        for (InvoiceItem item : items) {
            hasil.computeIfAbsent(item.getInvoice().getId(), k -> new ArrayList<>())
                    .add(new OutstandingInvoiceSlice.Item(
                            item.getProductId(),
                            item.getQty(),
                            item.getUnitPrice(),
                            item.getSubtotal()));
        }
        return hasil;
    }

    /**
     * Dokumen kunjungan trip — alasannya di {@link VisitDocumentSlice}.
     *
     * <p><b>Perakitannya DIDELEGASIKAN</b> ke {@link VisitDocumentAssembler} (24 Agu 2026).
     * Yang tertinggal di sini hanya transaksinya: relasi malas yang disentuh perakit
     * (mis. {@code r.getActivity().getId()}) menuntut session yang sama, dan batas transaksi
     * adalah keputusan pemanggil — bukan keputusan perakitnya.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public VisitDocumentSlice visitDocumentsByTrip(UUID tripId) {
        return visitDocumentAssembler.assemble(tripId);
    }

    /**
     * Jejak kunjungan satu trip — alasan lengkapnya di
     * {@link SalesTripClient#activitiesByTrip(UUID)}.
     *
     * <p>Penyaring dan urutannya seluruhnya di query. Yang dikerjakan di sini hanya dua
     * terjemahan yang memang tidak boleh hidup di SQL: ketiga enum menjadi String (enum
     * modul impl tak boleh menyeberang kontrak, PDD §2.4.1) dan jam dinding UTC menjadi
     * {@link java.time.Instant} — sama persis dengan yang dilakukan
     * {@code TripQueryServiceImpl} di modul trip.</p>
     *
     * <p><b>Tanpa pelabelan nama outlet</b>, seperti seluruh method lain di kelas ini:
     * outlet milik modul master, dan memanggilnya dari sini melahirkan dependency
     * melingkar ({@code SalesTripClientImpl → OutletClient → TripClient →
     * SalesTripClient}). Pemanggilnya — {@code TripMonitorServiceImpl} — sudah memegang
     * {@code OutletClient} dan melabelinya BATCH.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public List<TripActivitySlice> activitiesByTrip(UUID tripId) {
        if (tripId == null) {
            return List.of();
        }
        return activityRepository.findByTripOrderByCheckIn(tripId).stream()
                .map(row -> new TripActivitySlice(
                        row.id(),
                        row.outletId(),
                        row.kind().name(),
                        row.serviceType().name(),
                        row.status().name(),
                        instant(row.checkInAt()),
                        instant(row.completedAt()),
                        row.latitude(),
                        row.longitude(),
                        row.createdTz(),
                        // count() JPQL bertipe Long; nol ditetapkan di sini, bukan diserahkan
                        // ke unboxing — kunjungan tanpa foto adalah 0, bukan "tidak diketahui".
                        row.photoCount() == null ? 0 : row.photoCount().intValue()))
                .toList();
    }

    /**
     * {@link SalesTripClient#outletIdsWithActivityInTrips(Collection, Collection)}.
     *
     * <p>Berhenti di sini pada koleksi kosong tanpa menyentuh database: jawabannya sudah
     * pasti, dan {@code in ()} kosong bukan SQL yang sah — pola yang sama dengan
     * {@code RouteOutletRepository.findRouteIdsByOutletId} di modul master.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public Set<UUID> outletIdsWithActivityInTrips(Collection<UUID> outletIds,
                                                  Collection<UUID> tripIds) {
        if (outletIds == null || outletIds.isEmpty() || tripIds == null || tripIds.isEmpty()) {
            return Set.of();
        }
        return Set.copyOf(activityRepository.findOutletIdsWithActivity(outletIds, tripIds));
    }

    /**
     * Jam dinding UTC dari database → momen yang tak bergantung zona.
     *
     * <p>Kolom waktu di schema {@code sales} bertipe {@code timestamp without time zone}
     * berisi UTC (DB_SCHEMA §1). Kontrak {@code -client} membawa {@code Instant} supaya
     * pemanggilnya — monitor trip, yang menghitung UMUR data terhadap jam server — tidak
     * perlu mengetahui perjanjian tak tertulis "angka ini UTC". Pola dan alasannya sama
     * persis dengan {@code SalesPerformanceQueryServiceImpl.instant}; sengaja tidak ditarik
     * ke kelas bersama, sebab yang perlu dijaga tetap satu adalah ATURANNYA
     * (conventions.md §3.8, ditegakkan {@code UtcTimeZoneVerifier} yang menolak boot bila
     * zona JVM bukan UTC), bukan satu baris konversinya.</p>
     */
    private static Instant instant(LocalDateTime utcWallClock) {
        return utcWallClock == null ? null : utcWallClock.toInstant(ZoneOffset.UTC);
    }
}
