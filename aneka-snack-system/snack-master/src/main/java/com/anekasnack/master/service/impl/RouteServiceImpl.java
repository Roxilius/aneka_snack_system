package com.anekasnack.master.service.impl;

import com.anekasnack.master.entity.Route;
import com.anekasnack.master.entity.RouteOutlet;
import com.anekasnack.master.model.AssignRouteOutletsRequest;
import com.anekasnack.master.model.RouteRequest;
import com.anekasnack.master.model.RouteResponse;
import com.anekasnack.master.repository.OutletRepository;
import com.anekasnack.master.repository.RouteOutletRepository;
import com.anekasnack.master.repository.RouteRepository;
import com.anekasnack.master.service.RouteService;
import com.anekasnack.master.service.cache.MasterDataCache;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.trip.client.TripClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import static com.anekasnack.master.service.cache.MasterDataCache.RES_ROUTES;

/**
 * Rute kunjungan van (API_CONTRACT §4.7, FR-MD-05).
 *
 * <p>Catatan cache: daftar rute ikut di-cache {@link MasterDataCache} dengan namespace
 * versioning, sedangkan {@code tripCount} berasal dari modul trip — membuat atau menutup
 * trip TIDAK mem-{@code bumpVersion} namespace ini, jadi angkanya bisa basi paling lama
 * selama TTL cache. Itu diterima dengan sadar: yang menentukan boleh-tidaknya sebuah rute
 * dihapus adalah guard di {@link #delete} yang selalu bertanya ke DB saat itu juga, bukan
 * angka di layar. Yang bisa terjadi cuma penolakan yang menjelaskan dirinya sendiri.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class RouteServiceImpl implements RouteService {

    private static final TypeReference<PageResponse<RouteResponse>> PAGE_TYPE =
            new TypeReference<>() {
            };

    private final RouteRepository routeRepository;
    private final RouteOutletRepository routeOutletRepository;
    private final OutletRepository outletRepository;
    private final TripClient tripClient;
    private final MasterDataCache cache;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<RouteResponse> list(String search, Pageable pageable) {
        String params = search + ";" + PageResponses.params(pageable);
        return cache.list(RES_ROUTES, params, PAGE_TYPE,
                () -> toPage(routeRepository.search(likePattern(search), pageable)));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<RouteResponse> listByOutlet(UUID outletId, Pageable pageable) {
        String params = "outlet:" + outletId + ";" + PageResponses.params(pageable);
        return cache.list(RES_ROUTES, params, PAGE_TYPE,
                () -> toPage(routeRepository.findByOutletId(outletId, pageable)));
    }

    /**
     * Susunan outlet sehalaman diambil SEKALI via IN (anti N+1) — dipakai kedua daftar.
     * Jumlah trip juga: SATU query {@code group by} untuk seluruh halaman, bukan satu
     * pertanyaan per baris. Keduanya tidak tumbuh dengan jumlah rute yang ditampilkan.
     */
    private PageResponse<RouteResponse> toPage(Page<Route> page) {
        List<UUID> routeIds = page.getContent().stream().map(Route::getId).toList();
        Map<UUID, List<RouteOutlet>> byRoute = routeIds.isEmpty() ? Map.of()
                : routeOutletRepository.findByRouteIdInOrderBySequenceOrder(routeIds).stream()
                        .collect(Collectors.groupingBy(ro -> ro.getRoute().getId()));
        Map<UUID, Long> tripCounts = tripClient.countActiveByRouteIds(routeIds);
        return PageResponses.from(page.map(route ->
                toResponse(route, byRoute.getOrDefault(route.getId(), List.of()),
                        tripCounts.getOrDefault(route.getId(), 0L))));
    }

    @Override
    @Transactional(readOnly = true)
    public RouteResponse get(UUID id) {
        Route route = find(id);
        return toResponse(route, routeOutletRepository.findByRouteIdOrderBySequenceOrder(id),
                countActiveTrips(id));
    }

    @Override
    @Transactional
    public RouteResponse create(RouteRequest request) {
        ensureNameAvailable(request.name(), null);
        Route route = new Route();
        route.setName(request.name().trim());
        route.setDescription(request.description());
        Route saved = routeRepository.save(route);
        List<RouteOutlet> assignments = List.of();
        if (request.outletIds() != null && !request.outletIds().isEmpty()) {
            assignments = replaceAssignments(saved, sequentialItems(request.outletIds()));
        }
        cache.bumpVersion(RES_ROUTES);
        log.info("Route {} dibuat dengan {} outlet", saved.getName(), assignments.size());
        // tripCount konstanta 0 tanpa bertanya ke modul trip: rute yang baru lahir
        // mustahil sudah dipakai trip mana pun.
        return toResponse(saved, assignments, 0L);
    }

    @Override
    @Transactional
    public RouteResponse update(UUID id, RouteRequest request) {
        Route route = find(id);
        ensureNameAvailable(request.name(), id);
        route.setName(request.name().trim());
        route.setDescription(request.description());
        cache.bumpVersion(RES_ROUTES);
        return toResponse(route, routeOutletRepository.findByRouteIdOrderBySequenceOrder(id),
                countActiveTrips(id));
    }

    @Override
    @Transactional
    public RouteResponse assignOutlets(UUID id, AssignRouteOutletsRequest request) {
        Route route = find(id);
        List<RouteOutlet> assignments = replaceAssignments(route, request.outlets());
        cache.bumpVersion(RES_ROUTES);
        log.info("Route {} di-assign ulang: {} outlet", route.getName(), assignments.size());
        return toResponse(route, assignments, countActiveTrips(id));
    }

    @Override
    @Transactional
    public void delete(UUID id) {
        Route route = find(id);
        if (tripClient.existsActiveByRouteId(id)) {
            // 400, bukan 409: ini bukan bentrok identitas melainkan urutan kerja yang
            // belum dipenuhi — pola yang sama dengan CategoryServiceImpl.delete dan
            // PriceCodeServiceImpl.delete. Tanpa guard ini trip berjalan bisa menunjuk
            // rute yang sudah hilang; tak ada FK yang menahannya karena FK lintas modul
            // memang sengaja dilepas (PDD §2.4.2).
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Rute masih dipakai trip berjalan, tutup dulu tripnya");
        }
        routeRepository.delete(route);
        cache.bumpVersion(RES_ROUTES);
        log.info("Route {} dihapus (soft)", route.getName());
    }

    private Route find(UUID id) {
        return routeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Route " + id + " tidak ditemukan"));
    }

    /**
     * Nama unik antar rute AKTIF — cerminan {@code uq_routes_name_active} (V005).
     *
     * <p>Tanpa ini dua "Rute Aceh" bisa hidup berdampingan dan owner tidak punya cara
     * membedakannya di dropdown mana pun. 409 {@code DUPLICATE_RESOURCE}, sama seperti
     * nama kategori dan kode price code.</p>
     */
    private void ensureNameAvailable(String name, UUID selfId) {
        routeRepository.findByNameIgnoreCase(name.trim())
                .filter(existing -> !existing.getId().equals(selfId))
                .ifPresent(existing -> {
                    throw new BusinessException(ErrorCode.DUPLICATE_RESOURCE,
                            "Rute dengan nama '" + name.trim() + "' sudah ada");
                });
    }

    /** Pattern lowercase siap pakai — parameter null di lower() bikin PG gagal infer tipe. */
    private String likePattern(String search) {
        return search == null || search.isBlank()
                ? null : "%" + search.trim().toLowerCase() + "%";
    }

    /** Satu rute — bentuk batch dipakai ulang agar hanya ada SATU jalur hitung trip. */
    private long countActiveTrips(UUID routeId) {
        return tripClient.countActiveByRouteIds(List.of(routeId)).getOrDefault(routeId, 0L);
    }

    /**
     * Pola replace (idempotent): susunan lama dibuang seluruhnya, susunan
     * baru masuk sesuai request — UNIQUE(route_id, outlet_id) tetap aman
     * karena duplikat ditolak lebih dulu.
     *
     * <p>Daftar KOSONG sah dan berarti "keluarkan seluruh outlet dari rute ini" — lihat
     * {@link AssignRouteOutletsRequest}.</p>
     */
    private List<RouteOutlet> replaceAssignments(Route route,
                                                 List<AssignRouteOutletsRequest.Item> items) {
        Set<UUID> requestedIds = items.stream()
                .map(AssignRouteOutletsRequest.Item::outletId)
                .collect(Collectors.toSet());
        if (requestedIds.size() < items.size()) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Daftar outlet memuat outletId duplikat");
        }
        Set<UUID> foundIds = outletRepository.findAllById(requestedIds).stream()
                .map(outlet -> outlet.getId())
                .collect(Collectors.toSet());
        requestedIds.stream().filter(oid -> !foundIds.contains(oid)).findFirst()
                .ifPresent(missing -> {
                    throw new ResourceNotFoundException("Outlet " + missing + " tidak ditemukan");
                });
        routeOutletRepository.deleteByRouteId(route.getId());
        List<RouteOutlet> assignments = items.stream().map(item -> {
            RouteOutlet ro = new RouteOutlet();
            ro.setRoute(route);
            ro.setOutlet(outletRepository.getReferenceById(item.outletId()));
            ro.setSequenceOrder(item.sequenceOrder());
            return ro;
        }).toList();
        routeOutletRepository.saveAll(assignments);
        // Baca ulang dengan join fetch agar outletName terisi tanpa lazy-init.
        return routeOutletRepository.findByRouteIdOrderBySequenceOrder(route.getId());
    }

    /** outletIds saat create → sequenceOrder berjalan 1..n sesuai urutan kirim. */
    private List<AssignRouteOutletsRequest.Item> sequentialItems(List<UUID> outletIds) {
        return java.util.stream.IntStream.range(0, outletIds.size())
                .mapToObj(i -> new AssignRouteOutletsRequest.Item(outletIds.get(i), i + 1))
                .toList();
    }

    private RouteResponse toResponse(Route route, List<RouteOutlet> assignments, long tripCount) {
        List<RouteResponse.OutletOrderItem> outlets = assignments.stream()
                .map(ro -> new RouteResponse.OutletOrderItem(ro.getOutlet().getId(),
                        ro.getOutlet().getName(), ro.getSequenceOrder()))
                .toList();
        // outletCount TIDAK menambah query: susunannya memang sudah dimuat di sini.
        return new RouteResponse(route.getId(), route.getName(), route.getDescription(),
                route.isActive(), outlets.size(), tripCount, outlets);
    }
}
