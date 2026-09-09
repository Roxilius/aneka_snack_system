package com.anekasnack.trip.service.impl;

import com.anekasnack.trip.client.TripClientResponse;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.model.TripResponse;
import com.anekasnack.trip.repository.RouteTripCount;
import com.anekasnack.trip.repository.TripClosureRepository;
import com.anekasnack.trip.repository.TripRepository;
import com.anekasnack.trip.service.TripQueryService;
import com.anekasnack.trip.service.TripService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** Sisi baca trip untuk modul tetangga (kontrak {@code TripClient}). */
@Service
@RequiredArgsConstructor
public class TripQueryServiceImpl implements TripQueryService {

    /**
     * "Aktif" = belum ditutup. Himpunan ini dipakai OLEH KEDUA method supaya kolom
     * "Dipakai trip" di layar menghitung persis apa yang ditolak guard hapus — kalau
     * keduanya berbeda, baris bertulis "belum dipakai" bisa gagal dihapus.
     */
    private static final Set<TripStatus> ACTIVE =
            Set.of(TripStatus.PLANNED, TripStatus.IN_PROGRESS);

    private final TripRepository tripRepository;
    private final TripClosureRepository tripClosureRepository;
    /*
     * Sisi TULIS trip dipakai dari sisi BACA, dan itu memang arah yang benar di sini:
     * `findCurrentForSales` adalah SATU-SATUNYA definisi "trip yang sedang dijalani" di
     * sistem ini (TECH_DEBT T-3 melarang definisi kedua), dan menyalin kueri-nya ke kelas
     * ini akan membuat GET /trips/current dan GET /dashboard/sales bisa menunjuk trip yang
     * berbeda tanpa satu pun galat. Tidak ada siklus: TripServiceImpl tidak mengenal
     * TripQueryService.
     */
    private final TripService tripService;

    @Override
    @Transactional(readOnly = true)
    public boolean existsActiveByRouteId(UUID routeId) {
        return tripRepository.existsByRouteIdAndStatusIn(routeId, ACTIVE);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Long> countActiveByRouteIds(Collection<UUID> routeIds) {
        // `in ()` kosong bukan SQL yang sah — halaman kosong berhenti di sini.
        if (routeIds == null || routeIds.isEmpty()) {
            return Map.of();
        }
        List<RouteTripCount> rows = tripRepository.countByRouteIds(routeIds, ACTIVE);
        return rows.stream().collect(
                Collectors.toMap(RouteTripCount::routeId, RouteTripCount::total, (a, b) -> a));
    }

    /**
     * Memakai {@link #ACTIVE} yang sama dengan kedua method di atas — itu seluruh alasan
     * konstanta itu ada: guard hapus rute, guard hapus outlet, dan guard menyusun ulang
     * rute tidak boleh berselisih tentang trip mana yang menahan.
     */
    @Override
    @Transactional(readOnly = true)
    public Set<UUID> activeTripIdsByRouteId(UUID routeId) {
        return Set.copyOf(tripRepository.findIdsByRouteIdAndStatusIn(routeId, ACTIVE));
    }

    /**
     * Sengaja TIDAK memakai {@link #ACTIVE}: dashboard menghitung sales yang sedang di
     * jalan, dan trip berstatus {@code PLANNED} belum berangkat. Lihat javadoc
     * {@code TripClient.countInProgressTrips} untuk alasan penamaannya.
     */
    @Override
    @Transactional(readOnly = true)
    public long countInProgressTrips() {
        return tripRepository.countByStatus(TripStatus.IN_PROGRESS);
    }

    @Override
    @Transactional(readOnly = true)
    public long totalCashDeposited() {
        return tripClosureRepository.sumCashDeposited();
    }

    /**
     * Trip yang tidak ada juga {@code false}: bagi pemanggil, "tidak ada" dan "tidak
     * berjalan" sama-sama berarti dokumennya tidak boleh terbit — dan melempar 404 dari
     * sebuah guard memaksa setiap pemanggil menangkapnya hanya untuk mengubahnya jadi
     * penolakan yang sama.
     */
    @Override
    @Transactional(readOnly = true)
    public boolean isInProgress(UUID tripId) {
        return tripRepository.findById(tripId)
                .map(t -> t.getStatus() == TripStatus.IN_PROGRESS)
                .orElse(false);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<TripClientResponse> getTrip(UUID tripId) {
        return tripRepository.findById(tripId).map(TripQueryServiceImpl::toClientResponse);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, TripClientResponse> getTrips(Collection<UUID> tripIds) {
        if (tripIds == null || tripIds.isEmpty()) {
            return Map.of();
        }
        return tripRepository.findAllById(tripIds).stream()
                .collect(Collectors.toMap(Trip::getId, TripQueryServiceImpl::toClientResponse));
    }

    /**
     * Mendelegasi bulat-bulat ke {@code TripService.findCurrentForSales} — lihat javadoc
     * {@code TripClient.findCurrentForSales} untuk alasan larangan menulis definisi kedua.
     *
     * <p>Yang dilakukan di sini hanya penyempitan bentuk: {@code TripResponse} membawa nama
     * rute &amp; sales yang sudah dilengkapi batch, sedangkan pemanggil lintas modul cukup
     * menerima id-nya dan melabelinya lewat {@code RouteClient}/{@code UserClient} sendiri.
     * Membocorkan {@code TripResponse} keluar modul berarti {@code TripStatus} — enum milik
     * modul ini — ikut dipikul setiap pemanggil.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public Optional<TripClientResponse> findCurrentForSales(UUID salesUserId) {
        return tripService.findCurrentForSales(salesUserId)
                .map(TripQueryServiceImpl::toClientResponse);
    }

    private static TripClientResponse toClientResponse(Trip t) {
        return new TripClientResponse(t.getId(), t.getRouteId(), t.getSalesUserId(),
                t.getVanLocationId(), t.getStatus().name(), t.getPlannedStartDate(),
                t.getPlannedEndDate(), instant(t.getActualStartAt()),
                instant(t.getActualEndAt()));
    }

    private static TripClientResponse toClientResponse(TripResponse t) {
        return new TripClientResponse(t.id(), t.routeId(), t.salesUserId(),
                t.vanLocationId(), t.status().name(), t.plannedStartDate(),
                t.plannedEndDate(), instant(t.actualStartAt()),
                instant(t.actualEndAt()));
    }

    /**
     * Jam dinding UTC dari database → momen yang tak bergantung zona.
     *
     * <p>Kolom waktu di schema {@code trip} bertipe {@code timestamp without time zone}
     * berisi UTC (DB_SCHEMA §1). Kontrak {@code -client} membawa {@link Instant} supaya
     * pemanggilnya — reporting, yang menghitung batas harinya di WIB — tidak perlu
     * mengetahui perjanjian tak tertulis "angka ini UTC". Pola yang sama dipakai
     * {@code PerformanceTripSlice}.</p>
     */
    private static Instant instant(LocalDateTime utcWallClock) {
        return utcWallClock == null ? null : utcWallClock.toInstant(ZoneOffset.UTC);
    }
}
