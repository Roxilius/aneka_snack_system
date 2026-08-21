package com.anekasnack.trip.service.impl;

import com.anekasnack.trip.client.PerformanceExpenseSlice;
import com.anekasnack.trip.client.PerformanceTripSlice;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.entity.TripExpense;
import com.anekasnack.trip.repository.TripExpenseRepository;
import com.anekasnack.trip.repository.TripRepository;
import com.anekasnack.trip.repository.projection.SalesAmount;
import com.anekasnack.trip.repository.projection.SalesTripCount;
import com.anekasnack.trip.repository.projection.TripAmount;
import com.anekasnack.trip.repository.projection.TripSalesUser;
import com.anekasnack.trip.service.TripPerformanceQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Sisi baca trip untuk layar performance sales (kontrak {@code TripPerformanceClient}).
 *
 * <p>Definisi "trip beririsan dengan {@code [from, to)}" — aturan tunggal yang dipakai
 * {@link #tripCountBySales} dan {@link #tripsBySales}:</p>
 * <pre>
 *   planned_start_date &lt; (hari WIB terakhir yang termasuk periode) + 1 hari
 *   DAN (actual_end_at IS NULL ATAU actual_end_at &gt;= from)
 * </pre>
 * <p>Keduanya memakai {@link #plannedBefore} dan {@link #utc} yang SAMA. Kalau salah
 * satunya menghitung batasnya sendiri, angka pada kolom KPI berhenti cocok dengan
 * banyaknya baris trip tepat di bawahnya — dan tidak ada yang gagal, hanya tidak
 * berjumlah.</p>
 */
@Service
@RequiredArgsConstructor
public class TripPerformanceQueryServiceImpl implements TripPerformanceQueryService {

    /**
     * SATU-SATUNYA tempat modul ini mengenal zona waktu, dan itu terpaksa.
     *
     * <p>{@code trips.planned_start_date} adalah kolom {@code DATE} — tanggal tanpa jam.
     * Sebuah {@link Instant} tidak bisa dibandingkan dengannya tanpa lebih dulu memilih
     * kalender siapa yang dipakai: momen yang sama adalah "15 Agustus" di Jakarta dan
     * masih "14 Agustus" di UTC. Seluruh kolom waktu LAIN di modul ini bertipe timestamp
     * UTC dan dibandingkan apa adanya lewat {@link #utc}, tanpa menebak zona apa pun —
     * zona adalah keputusan PEMANGGIL (lihat javadoc {@code TripPerformanceClient}).</p>
     *
     * <p>WIB dipilih karena jadwal trip disusun di kantor pusat yang berada di zona itu:
     * "trip berangkat tanggal berapa" berarti tanggal menurut orang yang menuliskannya.
     * Reporting memakai zona yang sama untuk menghitung batas periodenya
     * ({@code DashboardPeriodRange.ZONE}) — nilainya kembar, tapi konstantanya tidak bisa
     * dipakai bersama: modul trip DILARANG mengimpor modul reporting (PDD §2.4.2), dan
     * menaikkannya ke {@code snack-common} melanggar aturan "common nol pengetahuan
     * domain" (conventions.md §3.6).</p>
     */
    private static final ZoneId JADWAL_ZONE = ZoneId.of("Asia/Jakarta");

    private final TripRepository tripRepository;
    private final TripExpenseRepository tripExpenseRepository;

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, UUID> salesUserIdByAllTrips() {
        return tripRepository.findAllSalesUserIds().stream()
                .collect(Collectors.toMap(TripSalesUser::tripId, TripSalesUser::salesUserId,
                        (a, b) -> a));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Long> tripCountBySales(Instant from, Instant to) {
        List<SalesTripCount> rows =
                tripRepository.countBySalesOverlapping(plannedBefore(to), utc(from));
        return rows.stream().collect(
                Collectors.toMap(SalesTripCount::salesUserId, SalesTripCount::total, (a, b) -> a));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Long> expenseTotalBySales(Instant from, Instant to) {
        List<SalesAmount> rows = tripExpenseRepository.sumBySalesBetween(utc(from), utc(to));
        return rows.stream().collect(
                Collectors.toMap(SalesAmount::salesUserId, SalesAmount::amount, (a, b) -> a));
    }

    @Override
    @Transactional(readOnly = true)
    public List<PerformanceTripSlice> tripsBySales(UUID salesUserId, Instant from, Instant to) {
        return tripRepository
                .findBySalesOverlapping(salesUserId, plannedBefore(to), utc(from)).stream()
                .map(TripPerformanceQueryServiceImpl::toSlice)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Long> expenseTotalByTripsBetween(Collection<UUID> tripIds, Instant from,
                                                      Instant to) {
        // `in ()` kosong bukan SQL yang sah — sales tanpa satu pun trip berhenti di sini.
        if (tripIds == null || tripIds.isEmpty()) {
            return Map.of();
        }
        List<TripAmount> rows =
                tripExpenseRepository.sumByTripsBetween(tripIds, utc(from), utc(to));
        return rows.stream().collect(
                Collectors.toMap(TripAmount::tripId, TripAmount::amount, (a, b) -> a));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Long> expenseTotalByTrips(Collection<UUID> tripIds) {
        // Penjagaan yang sama dengan varian ber-rentang di atas: `in ()` kosong bukan SQL
        // yang sah, dan sales yang sedang tidak menjalani trip adalah keadaan yang lazim.
        if (tripIds == null || tripIds.isEmpty()) {
            return Map.of();
        }
        return tripExpenseRepository.sumByTrips(tripIds).stream().collect(
                Collectors.toMap(TripAmount::tripId, TripAmount::amount, (a, b) -> a));
    }

    @Override
    @Transactional(readOnly = true)
    public List<PerformanceExpenseSlice> recentExpensesBySales(UUID salesUserId, Instant from,
                                                               Instant to, int limit) {
        // limit 0 (atau negatif) berarti pemanggil tidak ingin barisnya — jangan
        // diterjemahkan jadi PageRequest, yang menolak size 0 dengan IllegalArgument.
        if (limit <= 0) {
            return List.of();
        }
        return tripExpenseRepository
                .findRecentBySales(salesUserId, utc(from), utc(to), page(limit)).stream()
                .map(TripPerformanceQueryServiceImpl::toSlice)
                .toList();
    }

    /**
     * Batas atas untuk {@code planned_start_date}: hari WIB TERAKHIR yang masih termasuk
     * periode, ditambah satu hari, dibandingkan secara EKSKLUSIF.
     *
     * <p>{@code to} sendiri eksklusif, tapi yang dibandingkan dengannya adalah kolom DATE
     * — dan trip yang berangkat pada hari terakhir periode, pukul berapa pun, harus ikut
     * terhitung. Membandingkan {@code < tanggal WIB dari to} akan membuang seluruh trip
     * yang berangkat pada hari itu.</p>
     *
     * <p><b>Hari terakhir dicari dari {@code to} DIKURANGI satu nanodetik, bukan dari
     * {@code to} apa adanya.</b> Kedua bentuk {@code to} yang dikirim reporting berbeda
     * sifatnya: pada preset ({@code today}/{@code week}/{@code month}) {@code to} adalah
     * "sekarang" — jam berjalan di tengah hari, sehingga tanggalnya memang hari terakhir;
     * sedangkan pada rentang custom {@code to} adalah {@code dateTo + 1 hari} pukul 00:00
     * WIB, sehingga tanggalnya sudah SATU HARI melewati periode. Menambah satu hari lagi
     * di atasnya akan menarik masuk trip yang berangkat sehari SESUDAH rentang yang
     * diminta owner — dan tak ada yang terlihat salah, sebab jumlahnya hanya lebih
     * banyak, tidak error. Mundur satu nanodetik menyamakan kedua bentuk itu: keduanya
     * jatuh ke hari terakhir yang benar-benar termasuk periode.</p>
     */
    private static LocalDate plannedBefore(Instant to) {
        return to.minusNanos(1).atZone(JADWAL_ZONE).toLocalDate().plusDays(1);
    }

    /**
     * Kolom waktu di schema {@code trip} bertipe {@code timestamp without time zone}
     * berisi UTC (DB_SCHEMA §1), jadi batasnya diubah ke jam dinding UTC.
     *
     * <p>Ini hanya benar selama JVM berjalan di UTC: Hibernate mem-bind parameter
     * {@code LocalDateTime} lewat zona JVM, jadi di server WIB jam dinding ini mundur
     * 7 jam sebelum sampai ke database. {@code UtcTimeZoneVerifier} menolak boot bila
     * zonanya bukan UTC — tanpa penjaga itu kesalahannya tidak pernah muncul sebagai
     * error, hanya sebagai angka yang salah (conventions.md §3.8). Alasan yang sama sudah
     * ditulis di {@code SalesDashboardQueryServiceImpl.utc}.</p>
     */
    private static LocalDateTime utc(Instant instant) {
        return LocalDateTime.ofInstant(instant, ZoneOffset.UTC);
    }

    /** Arah sebaliknya: jam dinding UTC di kolom → titik waktu yang dibawa kontrak. */
    private static Instant toInstant(LocalDateTime utcWallClock) {
        return utcWallClock == null ? null : utcWallClock.toInstant(ZoneOffset.UTC);
    }

    /** Batas jumlah baris diterapkan DB lewat LIMIT, bukan dengan memotong list di sini. */
    private static Pageable page(int limit) {
        return PageRequest.of(0, limit);
    }

    private static PerformanceTripSlice toSlice(Trip t) {
        return new PerformanceTripSlice(t.getId(), t.getRouteId(), t.getStatus().name(),
                t.getPlannedStartDate(), toInstant(t.getActualStartAt()),
                toInstant(t.getActualEndAt()), t.getCreatedTz());
    }

    private static PerformanceExpenseSlice toSlice(TripExpense e) {
        return new PerformanceExpenseSlice(e.getId(), e.getDocNo(), e.getCategory().name(),
                e.getAmount(), toInstant(e.getSpentAt()), e.getCreatedTz());
    }
}
