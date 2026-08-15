package com.anekasnack.trip.service.impl;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.auth.client.UserClientResponse;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.master.client.RouteClient;
import com.anekasnack.master.client.RouteClientResponse;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.sales.client.SalesTripClient;
import com.anekasnack.sales.client.TripSalesTotals;
import com.anekasnack.stock.client.StockClient;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.entity.TripClosure;
import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.model.CloseTripRequest;
import com.anekasnack.trip.model.CreateTripRequest;
import com.anekasnack.trip.model.TripClosureResponse;
import com.anekasnack.trip.model.TripDetailResponse;
import com.anekasnack.trip.model.TripResponse;
import com.anekasnack.trip.repository.TripClosureRepository;
import com.anekasnack.trip.repository.TripExpenseRepository;
import com.anekasnack.trip.repository.TripRepository;
import com.anekasnack.trip.service.TripLookup;
import com.anekasnack.trip.service.TripService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Trip: buat, daftar, detail, tutup (API_CONTRACT §6.1).
 *
 * <p>Trip TIDAK pernah di-set {@code IN_PROGRESS} dari sini — statusnya berubah sebagai
 * AKIBAT muat van gudang (UC-O-16 Alt-A, lihat {@code VanLoadingServiceImpl}). Trip yang
 * "berjalan" tanpa muatan tidak berarti apa-apa, jadi tidak ada aksi "Mulai trip".</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TripServiceImpl implements TripService {

    private final TripRepository tripRepository;
    private final TripClosureRepository tripClosureRepository;
    private final TripExpenseRepository tripExpenseRepository;
    private final TripLookup lookup;
    private final RouteClient routeClient;
    private final UserClient userClient;
    private final StockClient stockClient;
    private final SalesTripClient salesTripClient;
    private final DocumentNumberClient documentNumberClient;

    @Override
    @Transactional
    public TripResponse create(CreateTripRequest req, UUID actorId) {
        // E1 — satu sales, satu trip BERJALAN (UC-O-16 E1). Diperiksa lebih dulu karena
        // inilah penolakan yang paling sering ditemui pembuat trip.
        if (tripRepository.existsBySalesUserIdAndStatus(req.salesUserId(), TripStatus.IN_PROGRESS)) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Sales ini masih menjalankan trip lain; van dimuat dari nol setiap trip "
                            + "sehingga dua trip berjalan membuat isi van tak bisa ditelusuri");
        }
        // E2 — rute tanpa outlet. Trip menyusuri daftar kunjungan; rute kosong
        // menghasilkan trip yang tidak bisa dikerjakan siapa pun.
        if (routeClient.countOutlets(req.routeId()) == 0) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Rute belum punya outlet; tambahkan urutan kunjungan sebelum membuat trip");
        }
        UUID vanLocationId = resolveVan(req.salesUserId(), req.vanLocationId());

        Trip trip = new Trip();
        trip.setRouteId(req.routeId());
        trip.setSalesUserId(req.salesUserId());
        trip.setVanLocationId(vanLocationId);
        trip.setPlannedStartDate(req.plannedStartDate());
        trip.setPlannedEndDate(req.plannedEndDate());
        trip.setNotes(req.notes());
        trip.setStatus(TripStatus.PLANNED);
        trip.setCreatedByUserId(actorId);
        trip.setCreatedTz(req.createdTz());
        Trip saved = tripRepository.save(trip);

        log.info("Trip {} dibuat untuk sales {} di rute {}", saved.getId(), req.salesUserId(),
                req.routeId());
        return toResponse(saved, routeNames(List.of(saved)), userNames(List.of(saved)));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<TripResponse> list(UUID salesUserId, TripStatus status, Pageable pageable) {
        Page<Trip> page = tripRepository.search(salesUserId, status, pageable);
        // Nama rute & sales dilengkapi SEKALI untuk seluruh halaman (anti N+1 lintas
        // modul); penjaganya ada di TripServiceImplTest.
        Map<UUID, RouteClientResponse> routes = routeNames(page.getContent());
        Map<UUID, String> users = userNames(page.getContent());
        return PageResponses.from(page.map(t -> toResponse(t, routes, users)));
    }

    @Override
    @Transactional(readOnly = true)
    public TripDetailResponse detail(UUID tripId) {
        Trip trip = lookup.resolveTrip(tripId);
        List<Trip> one = List.of(trip);
        RouteClientResponse route = routeNames(one).get(trip.getRouteId());
        String salesName = userNames(one).get(trip.getSalesUserId());
        TripSalesTotals sales = salesTripClient.totalsByTrip(tripId);
        long totalExpense = tripExpenseRepository.sumByTrip(tripId);

        return new TripDetailResponse(trip.getId(),
                trip.getRouteId(), route == null ? null : route.name(),
                trip.getSalesUserId(), salesName,
                trip.getVanLocationId(), trip.getStatus(),
                trip.getPlannedStartDate(), trip.getPlannedEndDate(),
                trip.getActualStartAt(), trip.getActualEndAt(), trip.getNotes(),
                new TripDetailResponse.Summary(sales.totalSales(), sales.totalCashCollected(),
                        sales.totalTransferCollected(), sales.totalOutstandingReceivable(),
                        totalExpense, expectedDeposit(sales.totalCashCollected(), totalExpense)),
                trip.getCreatedTz());
    }

    /**
     * {@code GET /trips/current} — lihat {@link TripService#findCurrentForSales} untuk alasan
     * penamaan dan pilihan DTO-nya.
     *
     * <p>Urutan pencariannya BUKAN selera: trip {@code IN_PROGRESS} adalah satu-satunya yang
     * bisa dikerjakan sales hari itu (biaya, ambil cargo, dan titip semuanya menuntutnya lewat
     * {@code TripLookup.ensureInProgress}), jadi ia harus menang bila ada. {@code PLANNED}
     * hanya jawaban cadangan supaya layar menyebut "menunggu muat van" — statusnya ikut
     * dibawa di respons justru agar klien bisa mematikan aksi yang pasti ditolak server.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public Optional<TripResponse> findCurrentForSales(UUID salesUserId) {
        return tripRepository.findFirstBySalesUserIdAndStatus(salesUserId, TripStatus.IN_PROGRESS)
                .or(() -> tripRepository
                        .findFirstBySalesUserIdAndStatusOrderByPlannedStartDateAscIdAsc(
                                salesUserId, TripStatus.PLANNED))
                // Satu baris: pelengkapan nama tetap lewat jalur batch yang sama dengan
                // list/detail, bukan pemanggilan client tersendiri — dua perakit TripResponse
                // berarti dua tempat yang bisa menyimpang saat kolomnya bertambah.
                .map(trip -> {
                    List<Trip> one = List.of(trip);
                    return toResponse(trip, routeNames(one), userNames(one));
                });
    }

    @Override
    @Transactional
    public TripClosureResponse close(UUID tripId, CloseTripRequest req, UUID actorId) {
        // Kunci baris: dua permintaan tutup yang bersamaan sama-sama membaca IN_PROGRESS
        // lalu sama-sama menerbitkan trip_closures, dan yang kedua gagal di constraint
        // UNIQUE(trip_id) sebagai 500 setelah nomor dokumen terlanjur terpakai.
        Trip trip = lookup.resolveTripForUpdate(tripId);

        // E2 — sudah ditutup. Diperiksa sebelum guard van supaya penutupan ulang menjawab
        // "sudah ditutup", bukan "van kosong" yang membingungkan.
        if (trip.getStatus() == TripStatus.CLOSED) {
            throw new BusinessException(ErrorCode.TRIP_NOT_ACTIVE,
                    "Trip sudah ditutup pada penutupan sebelumnya");
        }
        lookup.ensureInProgress(trip);

        // E1 — van harus BENAR-BENAR nol, seluruh kondisi. Prasyarat §6.1: gudang sudah
        // opname van, mengembalikan barang layak, dan me-write-off yang rusak. Menghitung
        // hanya yang layak jual membuat van bersisa barang rusak lolos ditutup, dan
        // saldonya menggantung di lokasi milik trip yang sudah selesai.
        long sisaVan = stockClient.totalQtyByLocation(trip.getVanLocationId());
        if (sisaVan != 0) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Van masih berisi " + sisaVan + " pcs; gudang harus mengosongkannya lewat "
                            + "opname van dan pemindahan/write-off sebelum trip ditutup");
        }
        // Titip terbuka & piutang BUKAN penghalang (UC-O-17 Alt-A/B): titipan bertahan
        // lintas-trip, dan piutang memang ditagih pada kunjungan berikutnya.

        TripSalesTotals sales = salesTripClient.totalsByTrip(tripId);
        long totalExpense = tripExpenseRepository.sumByTrip(tripId);

        TripClosure closure = new TripClosure();
        closure.setDocNo(documentNumberClient.next("TR"));   // di dalam transaksi (§8.5)
        closure.setTrip(trip);
        closure.setTotalSales(sales.totalSales());
        closure.setTotalCashCollected(sales.totalCashCollected());
        closure.setTotalTransferCollected(sales.totalTransferCollected());
        closure.setTotalOutstandingReceivable(sales.totalOutstandingReceivable());
        closure.setTotalExpense(totalExpense);
        closure.setCashDeposited(req.cashDeposited());
        closure.setNotes(req.notes());
        closure.setClosedByUserId(actorId);
        closure.setCreatedTz(req.createdTz());
        closure.setClosedAt(LocalDateTime.now());
        TripClosure saved = tripClosureRepository.save(closure);

        trip.setStatus(TripStatus.CLOSED);
        trip.setActualEndAt(saved.getClosedAt());

        long seharusnya = expectedDeposit(sales.totalCashCollected(), totalExpense);
        log.info("Trip {} ditutup ({}): setoran {} vs seharusnya {}", tripId, saved.getDocNo(),
                req.cashDeposited(), seharusnya);
        return toClosureResponse(saved);
    }

    /**
     * Setoran yang seharusnya: {@code Σ tunai − Σ expense}.
     *
     * <p>Komponen refund tidak ada — refund DIKELUARKAN dari cakupan MVP (keputusan
     * 12 Agu 2026); retur penjualan langsung diselesaikan lewat swap, yang tidak
     * menyentuh uang sama sekali. Rumus di {@code packages/calc/src/trip-deposit.ts}
     * tetap membawa parameternya dan dipanggil frontend dengan nol, sehingga fiturnya
     * bisa kembali tanpa merancang ulang.</p>
     *
     * <p>Dihitung di sini, bukan di layar: dialog tutup trip dan baris
     * {@code trip_closures} harus menyebut angka yang sama persis.</p>
     */
    private static long expectedDeposit(long totalCashCollected, long totalExpense) {
        return totalCashCollected - totalExpense;
    }

    private Map<UUID, RouteClientResponse> routeNames(List<Trip> trips) {
        return routeClient.getRoutes(trips.stream().map(Trip::getRouteId).collect(Collectors.toSet()));
    }

    private Map<UUID, String> userNames(List<Trip> trips) {
        return userClient.getUsers(trips.stream().map(Trip::getSalesUserId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(UserClientResponse::id,
                        UserClientResponse::fullName, (a, b) -> a));
    }

    /**
     * Van yang dipakai trip ini.
     *
     * <p>Dikosongkan klien → van MILIK sales itu, dibuatkan bila belum ada. Diisi →
     * dipakai apa adanya, tetapi DITOLAK bila vannya milik sales lain.</p>
     *
     * <p>Guard kepemilikan itu bukan formalitas: saldo stok disimpan per LOKASI, jadi trip
     * yang memakai van orang lain akan mencampur muatan dua sales di satu baris yang tidak
     * bisa dipisahkan lagi — dan guard "van harus kosong" saat tutup trip akan membaca
     * barang milik orang lain, lalu menolak menutup trip yang sebenarnya sudah bersih.</p>
     *
     * <p>Van TANPA pemilik tetap boleh dipakai siapa saja: baris lama (dan van cadangan
     * bersama) memang tak bertuan, dan menolaknya akan mematahkan data yang sudah ada.</p>
     */
    private UUID resolveVan(UUID salesUserId, UUID requestedVanId) {
        if (requestedVanId == null) {
            String salesName = userClient.getUser(salesUserId)
                    .map(UserClientResponse::fullName)
                    .orElse(null);
            return stockClient.findOrCreateVanForSales(salesUserId, salesName);
        }
        lookup.resolveLocation(requestedVanId, "vanLocationId", Set.of(StockLocationType.VAN));
        stockClient.vanOwner(requestedVanId).ifPresent(owner -> {
            if (!owner.equals(salesUserId)) {
                throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Van ini milik sales lain; saldo van disimpan per lokasi, sehingga "
                                + "dua sales yang memakai van sama akan mencampur muatannya");
            }
        });
        return requestedVanId;
    }

    /**
     * Nama yang tidak ditemukan dibiarkan null, bukan diisi "—": rute atau user yang
     * hilang adalah keadaan yang harus terlihat di layar, dan menggantinya dengan tanda
     * hubung di backend membuat frontend tak bisa lagi membedakannya dari nama kosong.
     */
    private static TripResponse toResponse(Trip t, Map<UUID, RouteClientResponse> routes,
                                           Map<UUID, String> users) {
        RouteClientResponse route = routes.get(t.getRouteId());
        return new TripResponse(t.getId(), t.getRouteId(), route == null ? null : route.name(),
                t.getSalesUserId(), users.get(t.getSalesUserId()), t.getVanLocationId(),
                t.getStatus(), t.getPlannedStartDate(), t.getPlannedEndDate(),
                t.getActualStartAt(), t.getActualEndAt(), t.getNotes(), t.getCreatedTz());
    }

    private static TripClosureResponse toClosureResponse(TripClosure c) {
        return new TripClosureResponse(c.getId(), c.getDocNo(), c.getTrip().getId(),
                c.getTotalSales(), c.getTotalCashCollected(), c.getTotalTransferCollected(),
                c.getTotalOutstandingReceivable(), c.getTotalExpense(), c.getCashDeposited(),
                c.getClosedAt(), c.getCreatedTz());
    }
}
