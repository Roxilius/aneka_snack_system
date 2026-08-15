package com.anekasnack.master.service.impl;

import com.anekasnack.master.client.RouteClient;
import com.anekasnack.master.client.RouteClientResponse;
import com.anekasnack.master.client.RouteOutletClientResponse;
import com.anekasnack.master.entity.Route;
import com.anekasnack.master.repository.IdCount;
import com.anekasnack.master.repository.RouteOutletRepository;
import com.anekasnack.master.repository.RouteRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Implementasi {@link RouteClient} — jalur sah modul lain membaca rute.
 *
 * <p>Baca-saja: modul trip tidak boleh mengubah rute, dan tidak ada satu pun method di
 * kontraknya yang menulis.</p>
 */
@Service
@RequiredArgsConstructor
public class RouteClientImpl implements RouteClient {

    private final RouteRepository routeRepository;
    private final RouteOutletRepository routeOutletRepository;

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, RouteClientResponse> getRoutes(Collection<UUID> routeIds) {
        if (routeIds.isEmpty()) {
            return Map.of();
        }
        List<Route> routes = routeRepository.findAllById(routeIds);
        if (routes.isEmpty()) {
            return Map.of();
        }
        // Jumlah outlet seluruh rute diambil SEKALI (group by), bukan per baris —
        // pemanggilnya melabeli satu halaman daftar trip.
        Map<UUID, Long> outletCounts = routeOutletRepository
                .countOutletsByRouteIds(routes.stream().map(Route::getId).toList())
                .stream().collect(Collectors.toMap(IdCount::id, IdCount::total));

        Map<UUID, RouteClientResponse> byId = new LinkedHashMap<>();
        for (Route route : routes) {
            byId.put(route.getId(), new RouteClientResponse(route.getId(), route.getName(),
                    route.isActive(), outletCounts.getOrDefault(route.getId(), 0L).intValue()));
        }
        return byId;
    }

    @Override
    @Transactional(readOnly = true)
    public List<RouteOutletClientResponse> getRouteOutlets(UUID routeId) {
        return routeOutletRepository.findByRouteIdOrderBySequenceOrder(routeId).stream()
                .map(ro -> new RouteOutletClientResponse(ro.getOutlet().getId(),
                        ro.getOutlet().getName(), ro.getSequenceOrder()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public int countOutlets(UUID routeId) {
        return Math.toIntExact(routeOutletRepository.countByRouteId(routeId));
    }
}
