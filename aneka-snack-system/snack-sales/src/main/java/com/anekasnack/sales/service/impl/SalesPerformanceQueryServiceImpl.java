package com.anekasnack.sales.service.impl;

import com.anekasnack.sales.client.PerformanceFocSlice;
import com.anekasnack.sales.client.PerformanceInvoiceSlice;
import com.anekasnack.sales.client.SalesPerformanceSlice;
import com.anekasnack.sales.client.SalesTripPerformanceSlice;
import com.anekasnack.sales.entity.FocTransaction;
import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.repository.ActivityRepository;
import com.anekasnack.sales.repository.ActivityVisitRow;
import com.anekasnack.sales.repository.FocTransactionRepository;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.QuotationRepository;
import com.anekasnack.sales.repository.TripFocTotal;
import com.anekasnack.sales.repository.TripInvoiceTotals;
import com.anekasnack.sales.repository.TripPerformanceTotals;
import com.anekasnack.sales.service.SalesPerformanceQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Implementasi {@code SalesPerformanceClient} — agregat penjualan untuk penilaian performa
 * sales (UC-O-23).
 *
 * <p><b>Query batch dulu, perulangan grup belakangan.</b> Penjualan dan FOC diambil SEKALI
 * untuk gabungan seluruh trip lalu dilipat di Java menurut grupnya; hanya kunjungan yang
 * ditanyakan per grup, sebab {@code COUNT(DISTINCT outlet_id)} memang tidak bisa dilipat —
 * outlet yang dikunjungi pada dua trip milik sales yang sama akan tercacah dua kali (K3).
 * Perulangan itu tidak menyeberangi batas modul, jadi ia bukan N+1 yang dilarang
 * conventions.md §3.5; yang dilarang adalah memanggil modul TETANGGA di dalam loop.</p>
 *
 * <p><b>Setiap koleksi trip dinormalkan lebih dulu</b> (buang null, buang duplikat). Bukan
 * kerapian: pemanggil merakit peta grup dari data trip, dan sebuah id yang muncul dua kali
 * di satu grup akan membuat penjualannya DILIPAT dua kali saat dijumlahkan di sini —
 * angkanya membesar tanpa satu pun galat. Duplikat di klausa {@code IN} sendiri tidak
 * berbahaya; yang berbahaya adalah penjumlahan sesudahnya.</p>
 *
 * <p><b>Koleksi kosong dijaga di setiap pintu masuk.</b> {@code in ()} bukan SQL yang sah,
 * dan pemanggil yang wajar memang bisa mengirim daftar kosong: sales yang belum pernah
 * menjalankan satu trip pun tetap menjadi baris tabel (K7).</p>
 */
@Service
@RequiredArgsConstructor
public class SalesPerformanceQueryServiceImpl implements SalesPerformanceQueryService {

    private final InvoiceRepository invoiceRepository;
    private final FocTransactionRepository focTransactionRepository;
    private final ActivityRepository activityRepository;
    /*
     * HANYA melayani KPI "penjualan" dashboard sales (§14.3), yang sejak 19 Agu 2026
     * dihitung dari QUOTATION — bukan invoice. Repository yang SAMA dengan jalur baca
     * quotation lain di modul ini, bukan salinan query: bila kelak quotation punya status
     * batal, aturannya berubah di satu tempat.
     */
    private final QuotationRepository quotationRepository;

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, SalesPerformanceSlice> aggregateByTripGroups(
            Map<UUID, Collection<UUID>> tripIdsByGroup, Instant from, Instant to) {
        if (tripIdsByGroup == null || tripIdsByGroup.isEmpty()) {
            return Map.of();
        }
        Map<UUID, Set<UUID>> grup = normalkanGrup(tripIdsByGroup);
        Set<UUID> semuaTrip = grup.values().stream()
                .flatMap(Set::stream)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        if (semuaTrip.isEmpty()) {
            return Map.of();
        }

        LocalDateTime awal = utc(from);
        LocalDateTime akhir = utc(to);

        Map<UUID, TripPerformanceTotals> penjualanPerTrip =
                invoiceRepository.sumByTripsBetween(semuaTrip, awal, akhir).stream()
                        .collect(Collectors.toMap(TripPerformanceTotals::tripId, t -> t));
        Map<UUID, Long> focPerTrip =
                focTransactionRepository.sumByTripsBetween(semuaTrip, awal, akhir).stream()
                        .collect(Collectors.toMap(TripFocTotal::tripId, TripFocTotal::focValue));

        Map<UUID, SalesPerformanceSlice> hasil = new LinkedHashMap<>();
        for (Map.Entry<UUID, Set<UUID>> entri : grup.entrySet()) {
            Set<UUID> trips = entri.getValue();
            if (trips.isEmpty()) {
                continue;
            }
            long totalSales = 0L;
            long invoiceCount = 0L;
            long focValue = 0L;
            for (UUID tripId : trips) {
                TripPerformanceTotals penjualan = penjualanPerTrip.get(tripId);
                if (penjualan != null) {
                    totalSales += penjualan.totalSales();
                    invoiceCount += penjualan.invoiceCount();
                }
                focValue += focPerTrip.getOrDefault(tripId, 0L);
            }

            // Satu query per grup — lihat javadoc kelas: distinct tidak bisa dilipat.
            ActivityVisitRow kunjungan = activityRepository.summarizeVisits(trips, awal, akhir);
            long outletVisited = kunjungan == null ? 0L : kunjungan.getVisitedOutlets();
            Integer rataMenit = rataMenit(kunjungan);

            // Grup tanpa satu pun jejak sengaja ABSEN; pemanggil memakai
            // SalesPerformanceSlice.empty(). Pola yang sama dengan SalesTripClientImpl.
            if (totalSales == 0L && invoiceCount == 0L && focValue == 0L
                    && outletVisited == 0L && rataMenit == null) {
                continue;
            }
            hasil.put(entri.getKey(), new SalesPerformanceSlice(
                    totalSales,
                    Math.toIntExact(invoiceCount),
                    Math.toIntExact(outletVisited),
                    focValue,
                    rataMenit));
        }
        return hasil;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Long> outstandingByTripGroups(Map<UUID, Collection<UUID>> tripIdsByGroup) {
        if (tripIdsByGroup == null || tripIdsByGroup.isEmpty()) {
            return Map.of();
        }
        Map<UUID, Set<UUID>> grup = normalkanGrup(tripIdsByGroup);
        Set<UUID> semuaTrip = grup.values().stream()
                .flatMap(Set::stream)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        if (semuaTrip.isEmpty()) {
            return Map.of();
        }

        // Memakai ulang sumByTrips — query yang SAMA dengan ringkasan trip (§6.1), bukan
        // salinan barunya. Aturan "mana yang dianggap masih beredar" (UNPAID/PARTIAL, tanpa
        // VOID) hidup di satu tempat; dua salinan bisa menyimpang sendiri-sendiri, dan
        // piutang seorang sales lalu berbeda dari piutang trip-tripnya tanpa ada yang tahu
        // yang mana yang benar. TANPA rentang waktu: piutang adalah SALDO (§14.5).
        Map<UUID, Long> sisaPerTrip = invoiceRepository.sumByTrips(semuaTrip).stream()
                .collect(Collectors.toMap(TripInvoiceTotals::tripId, TripInvoiceTotals::outstanding));

        Map<UUID, Long> hasil = new LinkedHashMap<>();
        for (Map.Entry<UUID, Set<UUID>> entri : grup.entrySet()) {
            long sisa = 0L;
            boolean adaTagihan = false;
            for (UUID tripId : entri.getValue()) {
                Long perTrip = sisaPerTrip.get(tripId);
                if (perTrip != null) {
                    sisa += perTrip;
                    adaTagihan = true;
                }
            }
            if (adaTagihan) {
                hasil.put(entri.getKey(), sisa);
            }
        }
        return hasil;
    }

    @Override
    @Transactional(readOnly = true)
    public long distinctOutletsVisited(Collection<UUID> tripIds, Instant from, Instant to) {
        Set<UUID> trips = normalkan(tripIds);
        if (trips.isEmpty()) {
            return 0L;
        }
        // Satu perhitungan distinct atas GABUNGAN seluruh trip, bukan penjumlahan kolom per
        // baris tabel: outlet yang dilayani dua sales hanya boleh dihitung sekali (§2.1).
        ActivityVisitRow kunjungan = activityRepository.summarizeVisits(trips, utc(from), utc(to));
        return kunjungan == null ? 0L : kunjungan.getVisitedOutlets();
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, SalesTripPerformanceSlice> aggregateByTrips(
            Collection<UUID> tripIds, Instant from, Instant to) {
        Set<UUID> trips = normalkan(tripIds);
        if (trips.isEmpty()) {
            return Map.of();
        }
        Map<UUID, SalesTripPerformanceSlice> hasil = new LinkedHashMap<>();
        for (TripPerformanceTotals baris : invoiceRepository.sumByTripsBetween(trips, utc(from), utc(to))) {
            hasil.put(baris.tripId(), new SalesTripPerformanceSlice(
                    baris.totalSales(), Math.toIntExact(baris.invoiceCount())));
        }
        return hasil;
    }

    @Override
    @Transactional(readOnly = true)
    public List<PerformanceInvoiceSlice> recentInvoices(
            Collection<UUID> tripIds, Instant from, Instant to, int limit) {
        Set<UUID> trips = normalkan(tripIds);
        if (trips.isEmpty() || limit <= 0) {
            return List.of();
        }
        List<Invoice> invoices =
                invoiceRepository.findRecentByTrips(trips, utc(from), utc(to), page(limit));
        return invoices.stream()
                .map(i -> new PerformanceInvoiceSlice(
                        i.getId(),
                        i.getDocNo(),
                        i.getOutletId(),
                        i.getTotalAmount(),
                        i.getPaidAmount(),
                        // name(), bukan toString(): toString boleh di-override dan pernah
                        // di-override; nama konstanta adalah yang menjadi kontrak wire.
                        i.getStatus().name(),
                        instant(i.getIssuedAt()),
                        i.getCreatedTz()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<PerformanceFocSlice> recentFocTransactions(
            Collection<UUID> tripIds, Instant from, Instant to, int limit) {
        Set<UUID> trips = normalkan(tripIds);
        if (trips.isEmpty() || limit <= 0) {
            return List.of();
        }
        List<FocTransaction> transaksi =
                focTransactionRepository.findRecentByTrips(trips, utc(from), utc(to), page(limit));
        return transaksi.stream()
                .map(f -> new PerformanceFocSlice(
                        f.getId(),
                        f.getDocNo(),
                        f.getOutletId(),
                        f.getReason().name(),
                        f.getTotalValue(),
                        instant(f.getGivenAt()),
                        f.getCreatedTz()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Set<UUID> visitedOutletIds(Collection<UUID> tripIds) {
        Set<UUID> trips = normalkan(tripIds);
        if (trips.isEmpty()) {
            return Set.of();
        }
        // TANPA rentang, dengan sengaja: yang ditanya "sudah pernah disinggahi SELAMA TRIP
        // INI", bukan "hari ini". Outlet yang dilayani kemarin tidak kembali menjadi
        // pekerjaan hari ini hanya karena jendela dashboard berpindah (§14.3).
        return new LinkedHashSet<>(activityRepository.findVisitedOutletIds(trips));
    }

    @Override
    @Transactional(readOnly = true)
    public long quotationValueByTrips(Collection<UUID> tripIds) {
        Set<UUID> trips = normalkan(tripIds);
        if (trips.isEmpty()) {
            return 0L;
        }
        return quotationRepository.sumSubtotalByTrips(trips);
    }

    /**
     * Rata-rata detik dari database → menit BULAT, atau {@code null} bila tak ada satu pun
     * kunjungan selesai.
     *
     * <p>Pembulatan terjadi di sini, sekali, atas rata-rata yang masih penuh: membulatkan
     * tiap kunjungan lebih dulu lalu merata-ratakannya menggeser hasilnya. {@code null}
     * diteruskan apa adanya — 0 menit berarti kunjungan yang selesai seketika, keadaan yang
     * BERBEDA dari "belum ada kunjungan".</p>
     */
    private static Integer rataMenit(ActivityVisitRow kunjungan) {
        if (kunjungan == null || kunjungan.getAvgDurationSeconds() == null) {
            return null;
        }
        return (int) Math.round(kunjungan.getAvgDurationSeconds() / 60.0);
    }

    /**
     * Buang null dan duplikat, pertahankan urutan pemanggil.
     *
     * <p>Duplikat adalah yang berbahaya: id trip yang muncul dua kali dalam satu grup akan
     * membuat penjualannya dijumlahkan dua kali saat hasil per-trip dilipat.</p>
     */
    private static Set<UUID> normalkan(Collection<UUID> tripIds) {
        if (tripIds == null || tripIds.isEmpty()) {
            return Set.of();
        }
        return tripIds.stream()
                .filter(Objects::nonNull)
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    /** {@link #normalkan} untuk setiap grup; grup ber-nilai null menjadi grup kosong. */
    private static Map<UUID, Set<UUID>> normalkanGrup(Map<UUID, Collection<UUID>> tripIdsByGroup) {
        Map<UUID, Set<UUID>> grup = new LinkedHashMap<>();
        for (Map.Entry<UUID, Collection<UUID>> entri : tripIdsByGroup.entrySet()) {
            if (entri.getKey() == null) {
                continue;
            }
            grup.put(entri.getKey(), normalkan(entri.getValue()));
        }
        return grup;
    }

    /**
     * Batas rentang {@link Instant} → jam dinding UTC, karena kolom waktu di schema
     * {@code sales} bertipe {@code timestamp without time zone} berisi UTC (DB_SCHEMA §1).
     *
     * <p>Alasan lengkapnya — dan kenapa ini hanya benar selama JVM berjalan di UTC —
     * ada di {@code SalesDashboardQueryServiceImpl.utc}. Sengaja tidak ditarik ke kelas
     * bersama: yang perlu dijaga tetap satu adalah ATURANNYA (conventions.md §3.8, ditegakkan
     * {@code UtcTimeZoneVerifier} yang menolak boot bila zonanya bukan UTC), bukan satu baris
     * konversinya.</p>
     */
    private static LocalDateTime utc(Instant instant) {
        return LocalDateTime.ofInstant(instant, ZoneOffset.UTC);
    }

    /**
     * Kebalikan {@link #utc}: jam dinding UTC dari database → momen yang tak bergantung zona.
     *
     * <p>Slice performa membawa {@link Instant}, berbeda dari {@code RecentInvoiceSlice} yang
     * membawa {@code LocalDateTime} apa adanya. Bentuk lama menuntut pembacanya tahu
     * perjanjian tak tertulis "angka ini UTC"; {@link Instant} membawa momennya sendiri,
     * sehingga tak ada pembaca yang bisa salah menafsirkannya.</p>
     */
    private static Instant instant(LocalDateTime utcWallClock) {
        return utcWallClock == null ? null : utcWallClock.toInstant(ZoneOffset.UTC);
    }

    /** Batas jumlah baris diterapkan DB lewat LIMIT, bukan dengan memotong list di sini. */
    private static Pageable page(int limit) {
        return PageRequest.of(0, limit);
    }
}
