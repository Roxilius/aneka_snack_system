package com.anekasnack.trip.service.impl;

import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.repository.RouteTripCount;
import com.anekasnack.trip.repository.TripClosureRepository;
import com.anekasnack.trip.repository.TripRepository;
import com.anekasnack.trip.service.TripQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.List;
import java.util.Map;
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
}
