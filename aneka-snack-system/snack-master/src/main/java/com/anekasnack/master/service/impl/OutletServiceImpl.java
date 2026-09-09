package com.anekasnack.master.service.impl;

import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.master.entity.Outlet;
import com.anekasnack.master.entity.OutletStatus;
import com.anekasnack.master.entity.PriceCode;
import com.anekasnack.master.entity.Province;
import com.anekasnack.master.entity.Route;
import com.anekasnack.master.entity.RouteOutlet;
import com.anekasnack.master.model.OutletRequest;
import com.anekasnack.master.model.OutletResponse;
import com.anekasnack.master.repository.OutletRepository;
import com.anekasnack.master.repository.PriceCodeRepository;
import com.anekasnack.master.repository.ProvinceRepository;
import com.anekasnack.master.repository.RouteOutletRepository;
import com.anekasnack.master.repository.RouteRepository;
import com.anekasnack.master.service.OutletService;
import com.anekasnack.master.service.cache.MasterDataCache;
import com.anekasnack.common.event.NotificationEvent;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.sales.client.SalesReceivableClient;
import com.anekasnack.trip.client.TripClient;
import com.anekasnack.trip.client.TripClientResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import com.anekasnack.common.event.AuditLogPublisher;
import com.anekasnack.common.event.AuditSnapshot;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

import static com.anekasnack.master.service.cache.MasterDataCache.RES_OUTLETS;
import static com.anekasnack.master.service.cache.MasterDataCache.RES_PRICES;
import static com.anekasnack.master.service.cache.MasterDataCache.RES_ROUTES;

/**
 * Outlet (API_CONTRACT §4.5). Outlet lahir {@code ACTIVE} dan langsung bisa bertransaksi —
 * persetujuan owner DICABUT 2 Sep 2026, alasannya di {@link OutletStatus}.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class OutletServiceImpl implements OutletService {

    private static final TypeReference<PageResponse<OutletResponse>> PAGE_TYPE =
            new TypeReference<>() {
            };

    /** Nama peran penerima notifikasi outlet baru — sejajar {@code PERAN_GUDANG} di modul trip. */
    private static final String ROLE_OWNER = "OWNER";

    /** {@code TripClientResponse.status()} adalah String nama enum, bukan enum modul trip. */
    private static final String TRIP_IN_PROGRESS = "IN_PROGRESS";

    private final OutletRepository outletRepository;
    private final ProvinceRepository provinceRepository;
    private final PriceCodeRepository priceCodeRepository;
    private final RouteRepository routeRepository;
    private final RouteOutletRepository routeOutletRepository;
    private final SalesReceivableClient salesReceivableClient;
    private final TripClient tripClient;
    private final MasterDataCache cache;
    private final ApplicationEventPublisher eventPublisher;
    private final AuditLogPublisher auditLogPublisher;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<OutletResponse> list(OutletStatus status, String search, UUID provinceId,
                                             Pageable pageable) {
        String params = status + ";" + search + ";" + provinceId + ";" + PageResponses.params(pageable);
        return cache.list(RES_OUTLETS, params, PAGE_TYPE,
                () -> PageResponses.from(outletRepository
                        .search(status, likePattern(search), provinceId, pageable)
                        .map(this::toResponse)));
    }

    @Override
    @Transactional(readOnly = true)
    public OutletResponse get(UUID id) {
        return toResponse(find(id));
    }

    /**
     * Buat outlet — selalu {@code ACTIVE}, siapa pun pembuatnya (persetujuan dicabut
     * 2 Sep 2026, {@link OutletStatus}).
     *
     * <p><b>Id boleh datang dari KLIEN</b> (pola J8). Perangkat sales menyuplai UUID v4-nya
     * sendiri supaya outlet yang baru didaftarkan offline bisa langsung dikunjungi di menit
     * berikutnya: dokumen kunjungan harus menunjuk sebuah id, dan id yang baru lahir di
     * server belum ada di perangkat yang sedang tanpa sinyal. Bentrok dibalas 409.</p>
     *
     * <p><b>Gotcha J8:</b> id yang ditetapkan membuat Spring Data memanggil {@code merge()},
     * jadi yang dipakai adalah HASIL {@code saveAndFlush}, bukan objek yang tadi dirakit.</p>
     */
    @Override
    @Transactional
    public OutletResponse create(OutletRequest request, UUID userId, boolean isOwner) {
        ensureCodeAvailable(request.code(), null);
        ensureIdAvailable(request.id());
        Outlet outlet = new Outlet();
        outlet.setId(request.id());
        apply(outlet, request);
        outlet.setCreatedByUserId(userId);
        outlet.setStatus(OutletStatus.ACTIVE);
        // saveAndFlush: @CreationTimestamp baru terisi saat flush — tanpa ini
        // createdAt di response create selalu null.
        Outlet saved = outletRepository.saveAndFlush(outlet);
        attachToRunningTripRoute(saved, request.tripId());
        // RES_PRICES ikut: `outletCount` di daftar price code berubah oleh outlet baru
        // yang langsung memakai sebuah code — tanpa tabel harga disentuh sama sekali.
        cache.bumpVersion(RES_OUTLETS, RES_PRICES);
        if (!isOwner) {
            notifyOwner(saved);
        }
        auditLogPublisher.publish("outlets", saved.getId(), "CREATE",
                null, auditSnapshot(saved), "Outlet '" + saved.getName() + "' didaftarkan");
        log.info("Outlet {} dibuat oleh {}", saved.getName(), userId);
        return toResponse(saved);
    }

    /**
     * Kabari owner bahwa ada outlet baru — PEMBERITAHUAN, bukan pekerjaan: tak ada tombol
     * yang menunggu ditekan, sebab tak ada lagi yang perlu disetujui.
     *
     * <p><b>EVENT, bukan panggilan langsung ke modul notifikasi</b> — alasan yang sama
     * dengan {@code TopupServiceImpl}: outlet yang sudah tersimpan tidak boleh dianulir
     * hanya karena barisnya gagal ditulis di sana. Pendengarnya memang belum ada (modul
     * notification baru sampai entity), jadi event terpancar tanpa penyimpan dan owner
     * tetap menemukannya di {@code GET /outlets}.</p>
     *
     * <p>Tidak diterbitkan bila owner sendiri yang membuat: mengabari seseorang tentang
     * perbuatannya sendiri hanya melatihnya mengabaikan notifikasi.</p>
     */
    private void notifyOwner(Outlet outlet) {
        eventPublisher.publishEvent(NotificationEvent.toRole("OUTLET_CREATED", ROLE_OWNER,
                "Outlet baru didaftarkan",
                outlet.getName() + " — " + outlet.getCity(),
                "/owner/outlets",
                Map.of("outletId", outlet.getId().toString())));
    }

    /**
     * Sisipkan outlet baru sebagai perhentian TERAKHIR pada rute trip yang sedang berjalan.
     *
     * <p><b>Menulis ke data RUTE milik owner dengan sengaja.</b> Outlet yang didaftarkan
     * sales adalah pelanggan baru yang permanen — koordinasinya sudah terjadi lewat telepon
     * sebelum form dibuka — bukan mampiran sekali jalan. Tanpa baris ini outlet itu tidak
     * pernah muncul di Rencana kunjungan mana pun: {@code trips} menunjuk RUTE, dan daftar
     * perhentiannya hidup di {@code master.route_outlets}, bukan di trip.</p>
     *
     * <p><b>Diam-diam tidak melakukan apa-apa</b> bila {@code tripId} kosong, tripnya tak
     * ditemukan, atau tripnya belum/sudah tidak berjalan. Bukan galat: outletnya tetap sah
     * tercatat, hanya tidak menempel ke rencana kunjungan — dan menggagalkan pendaftaran
     * demi keanggotaan rute berarti sales yang berdiri di depan toko pulang tanpa outlet.
     * Layar mobile yang MENGATAKAN keadaan ini, bukan galat dari sini.</p>
     */
    private void attachToRunningTripRoute(Outlet outlet, UUID tripId) {
        if (tripId == null) {
            return;
        }
        Optional<TripClientResponse> trip = tripClient.getTrip(tripId);
        if (trip.isEmpty() || !TRIP_IN_PROGRESS.equals(trip.get().status())) {
            log.info("Outlet {} tidak ditempelkan ke rute: trip {} tidak berjalan",
                    outlet.getId(), tripId);
            return;
        }
        UUID routeId = trip.get().routeId();
        Route route = routeRepository.findById(routeId).orElse(null);
        if (route == null) {
            log.warn("Outlet {} tidak ditempelkan: rute {} tidak ditemukan", outlet.getId(), routeId);
            return;
        }
        RouteOutlet assignment = new RouteOutlet();
        assignment.setRoute(route);
        assignment.setOutlet(outlet);
        assignment.setSequenceOrder(
                routeOutletRepository.maxSequenceOrderByRouteId(routeId).orElse(0) + 1);
        routeOutletRepository.save(assignment);
        cache.bumpVersion(RES_ROUTES);
        log.info("Outlet {} disisipkan ke rute {} sebagai perhentian terakhir",
                outlet.getName(), routeId);
    }

    @Override
    @Transactional
    public OutletResponse update(UUID id, OutletRequest request) {
        Outlet outlet = find(id);
        ensureCodeAvailable(request.code(), outlet.getCode());
        // Potret DULU: entity JPA mutable & dirty-checked, jadi memotretnya setelah apply()
        // menghasilkan before yang identik dengan after — diff kosong tanpa satu pun gejala.
        Map<String, Object> before = auditSnapshot(outlet);
        apply(outlet, request);
        // outletName menumpang di susunan outlet list routes → ikut naik. RES_PRICES juga:
        // mengganti price code sebuah outlet mengubah `outletCount` dua price code
        // sekaligus (yang ditinggalkan dan yang dituju).
        cache.bumpVersion(RES_OUTLETS, RES_ROUTES, RES_PRICES);
        cache.evict(MasterDataCache.outletKey(id));
        auditLogPublisher.publish("outlets", outlet.getId(), "UPDATE",
                before, auditSnapshot(outlet), "Outlet '" + outlet.getName() + "' diubah");
        return toResponse(outlet);
    }

    /**
     * Soft delete outlet — tertahan bila piutangnya belum lunas (API_CONTRACT §4.5,
     * 14 Agu 2026).
     *
     * <p><b>Kenapa guard ini perlu justru karena hapusnya SOFT.</b> Barisnya hanya
     * ditandai {@code deleted_at} lalu disembunyikan {@code @SQLRestriction} dari setiap
     * query berikutnya, sedangkan {@code sales.invoices} tidak ikut tersentuh. Akibatnya
     * bukan baris yatim yang berisik, melainkan sesuatu yang jauh lebih sunyi: tagihannya
     * tetap muncul di {@code GET /receivables/aging} sebagai baris yang {@code OutletClient}
     * tak bisa lagi terjemahkan namanya — pekerjaan penagihan yang tak bisa dikenali dari
     * layar mana pun, dan uangnya nyata.</p>
     *
     * <p>Ditanyakan lewat {@code SalesReceivableClient}, bukan join: FK lintas modul
     * sengaja dilepas (PDD §2.4.2), jadi kontrak client adalah satu-satunya jalur sah
     * master mengetahui keadaan di schema {@code sales}. Bentuknya menirukan guard yang
     * SUDAH ada — {@code RouteServiceImpl.delete} lewat
     * {@code TripClient.existsActiveByRouteId} — hanya berganti modul tujuan.</p>
     *
     * <p><b>Guard KEDUA menyusul 15 Agu 2026: trip aktif kini ikut menahan.</b> Blok ini
     * dulu menutup dengan "trip aktif sengaja TIDAK ikut menahan" — outlet yang selalu
     * bayar tunai karena itu tetap bisa dihapus di tengah perjalanan, dan perhentian di
     * rute yang sedang disusuri sales kehilangan namanya. Kedua guard merusak hal yang
     * sama lewat pintu berbeda; yang membedakan hanya apa yang harus dilakukan pengguna
     * untuk membukanya, dan karena itu kodenya pun dua.</p>
     */
    @Override
    @Transactional
    public void delete(UUID id) {
        Outlet outlet = find(id);
        if (salesReceivableClient.hasOutstandingReceivable(id)) {
            /*
             * 422 ber-kode SENDIRI, bukan VALIDATION_FAILED seperti pada hapus rute:
             * bentuk permintaannya sah sepenuhnya, yang belum terpenuhi adalah syarat
             * bisnisnya — sejajar OUTLET_NOT_PENDING. Kode tersendiri juga yang membuat
             * layar bisa mengarahkan pengguna ke halaman piutang outlet itu alih-alih
             * hanya menampilkan kalimat galat.
             *
             * Yang menahan HANYA invoice UNPAID/PARTIAL. PAID dan VOID adalah riwayat,
             * dan menahan penghapusan selamanya hanya karena outlet pernah bertransaksi
             * membuat outlet lama menumpuk tanpa cara membersihkannya.
             */
            throw new BusinessException(ErrorCode.OUTLET_HAS_OUTSTANDING_RECEIVABLE,
                    "Outlet " + outlet.getName() + " masih punya piutang berjalan, "
                            + "lunasi dulu sebelum menghapus");
        }
        ensureNotOnActiveTrip(outlet);
        Map<String, Object> before = auditSnapshot(outlet);
        outletRepository.delete(outlet);
        // prices ikut: `outletCount` price code yang dipakainya berkurang satu.
        cache.bumpVersion(RES_OUTLETS, RES_ROUTES, RES_PRICES);
        cache.evict(MasterDataCache.outletKey(id));
        auditLogPublisher.publish("outlets", id, "DELETE",
                before, null, "Outlet '" + outlet.getName() + "' dihapus");
        log.info("Outlet {} dihapus (soft)", outlet.getName());
    }

    /**
     * Potret outlet untuk jejak audit (FR-AUDIT-01).
     *
     * <p>Daftar field DIPILIH, bukan salinan baris: potret yang merangkum seluruh entity
     * akan ikut membawa apa pun yang kelak ditambahkan ke tabel, termasuk yang tak layak
     * dipajang di layar audit. Nama provinsi dan price code ikut disertakan — jejak yang
     * hanya berisi UUID berhenti terbaca begitu baris rujukannya berubah.
     */
    private Map<String, Object> auditSnapshot(Outlet outlet) {
        return AuditSnapshot.of()
                .put("code", outlet.getCode())
                .put("name", outlet.getName())
                .put("address", outlet.getAddress())
                .put("city", outlet.getCity())
                .put("province", outlet.getProvince() == null ? null : outlet.getProvince().getName())
                .put("priceCode", outlet.getPriceCode() == null ? null : outlet.getPriceCode().getCode())
                .put("contactPerson", outlet.getContactPerson())
                .put("contactPhone", outlet.getContactPhone())
                .put("paymentTermDays", outlet.getPaymentTermDays())
                .put("status", outlet.getStatus() == null ? null : outlet.getStatus().name())
                .build();
    }

    /** Kontrak lintas modul (OutletClient) — di-cache per-entity. */
    @Override
    @Transactional(readOnly = true)
    public Optional<OutletClientResponse> getOutlet(UUID outletId) {
        return cache.entity(MasterDataCache.outletKey(outletId), OutletClientResponse.class,
                () -> outletRepository.findByIdWithProvince(outletId)
                        .map(OutletServiceImpl::toClientResponse));
    }

    /**
     * Isi koordinat dari GPS sales, HANYA bila keduanya masih kosong (§7.1, D13–D16).
     *
     * <p><b>Pemeriksaan dan penulisannya satu operasi di dalam modul yang memiliki
     * tabelnya</b>, bukan di modul sales yang memanggilnya. Kalau pemanggil yang
     * membaca-lalu-menulis, dua check-in yang hampir bersamaan bisa sama-sama membaca
     * "kosong" lalu yang belakangan menimpa yang duluan — persis hal yang aturan "jangan
     * menimpa" ini ada untuk mencegahnya.</p>
     *
     * <p><b>Diam-diam tidak melakukan apa-apa dalam empat keadaan</b>, dan tak satu pun
     * dianggap galat: koordinat kiriman tidak lengkap (GPS gagal mengunci), outlet tidak
     * ditemukan, koordinatnya sudah terisi, atau outletnya sudah terhapus
     * ({@code @SQLRestriction} membuatnya tak terbaca). Pemanggilnya adalah check-in di
     * depan pemilik toko — menggagalkannya demi master data berarti kunjungan yang benar
     * terjadi tidak tercatat sama sekali.</p>
     *
     * <p><b>Status outlet tidak diperiksa.</b> Outlet yang baru didaftarkan sales justru yang
     * paling membutuhkannya: ia lahir dari lapangan (UC-S-05) dan lazimnya tanpa koordinat.</p>
     *
     * <p>Cache di-evict + versi daftar di-bump karena baris ini benar-benar berubah — tanpa
     * itu layar peta owner tetap memajang outlet tanpa titik sampai cache-nya kedaluwarsa
     * sendiri.</p>
     */
    @Override
    @Transactional
    public boolean fillCoordinatesIfEmpty(UUID outletId, BigDecimal latitude, BigDecimal longitude) {
        if (outletId == null || latitude == null || longitude == null) {
            return false;
        }
        Optional<Outlet> found = outletRepository.findById(outletId);
        if (found.isEmpty()) {
            log.warn("Koordinat outlet {} tidak diisi: outlet tidak ditemukan", outletId);
            return false;
        }
        Outlet outlet = found.get();
        if (outlet.getLatitude() != null || outlet.getLongitude() != null) {
            return false;
        }
        outlet.setLatitude(latitude);
        outlet.setLongitude(longitude);
        outletRepository.save(outlet);
        cache.bumpVersion(RES_OUTLETS);
        cache.evict(MasterDataCache.outletKey(outletId));
        log.info("Koordinat outlet {} terisi dari GPS lapangan", outletId);
        return true;
    }

    /**
     * Batch (OutletClient) — SATU query {@code findAllById} untuk semua id, bukan N×
     * {@link #getOutlet}. Sengaja tanpa per-entity cache dengan alasan yang sama seperti
     * {@code ProductServiceImpl.getProducts}: satu round-trip DB sudah optimal, dan hasil
     * parsial (outlet terhapus) cukup dibiarkan hilang dari map.
     */
    @Override
    @Transactional(readOnly = true)
    public Map<UUID, OutletClientResponse> getOutlets(Collection<UUID> outletIds) {
        if (outletIds == null || outletIds.isEmpty()) {
            return Map.of();
        }
        return outletRepository.findAllWithProvinceByIdIn(outletIds).stream()
                .map(OutletServiceImpl::toClientResponse)
                .collect(Collectors.toMap(OutletClientResponse::id, r -> r));
    }

    /**
     * Satu-satunya tempat entity Outlet diterjemahkan ke kontrak lintas modul.
     *
     * <p>Ditarik keluar dari kedua pemanggilnya saat potretnya diperlebar untuk
     * {@code /sync/pull} (15 Agu 2026): dengan sebelas field, dua salinan susunan argumen
     * yang berdampingan adalah undangan bagi sepasang nilai tertukar — dan
     * {@code address} yang tertukar dengan {@code city} tidak menghasilkan galat apa pun,
     * hanya alamat yang salah di ponsel sales.</p>
     *
     * <p>{@code getPriceCode()} boleh {@code null} (§4.6) — {@code getId()} pada proxy
     * malas Hibernate tidak menyentuh database, jadi tidak ada query tersembunyi di sini
     * selama pemanggilnya sudah mem-{@code fetch} provinsi.</p>
     */
    private static OutletClientResponse toClientResponse(Outlet o) {
        return new OutletClientResponse(
                o.getId(),
                o.getCode(),
                o.getName(),
                o.getAddress(),
                o.getCity(),
                o.getProvince().getId(),
                o.getProvince().getName(),
                o.getLatitude(),
                o.getLongitude(),
                o.getStatus().name(),
                o.getPriceCode() == null ? null : o.getPriceCode().getId(),
                o.getContactPhone(),
                o.getPaymentTermDays());
    }

    /**
     * Guard kedua hapus outlet: outlet ini masih jadi perhentian trip AKTIF
     * ({@code PLANNED} + {@code IN_PROGRESS})?
     *
     * <p><b>Dirakit DI SINI, bukan ditanyakan sebagai satu pertanyaan ke modul trip.</b>
     * {@code trip.trips} menunjuk RUTE, bukan outlet — modul trip tidak menyimpan satu pun
     * {@code outlet_id} — jadi {@code TripClient.existsActiveByOutletId} mustahil ada tanpa
     * trip lebih dulu bertanya balik ke master. Hubungan outlet→rute justru dimiliki modul
     * ini ({@code master.route_outlets}), sehingga arah yang benar: master menerjemahkan
     * outlet jadi daftar rute, lalu bertanya sekali ke trip.</p>
     *
     * <p><b>Sengaja memakai ulang {@code countActiveByRouteIds} yang sudah ada.</b> Untuk
     * guard, {@code exists} memang lebih hemat daripada {@code group by} penuh — tapi
     * penghematan itu tidak terasa pada satu outlet yang masuk segelintir rute, sedangkan
     * ongkosnya nyata: satu method lagi di kontrak lintas modul yang harus dipahami dan
     * dijaga selamanya. Jangan "mengoptimalkannya" jadi {@code existsActiveByRouteIds}.
     * Bonusnya, arti "aktif" otomatis tetap SATU dengan guard hapus rute.</p>
     *
     * <p>Daftar rute kosong berhenti di sini tanpa menyentuh modul trip sama sekali:
     * jawabannya sudah pasti, dan {@code in ()} kosong bukan SQL yang sah.</p>
     */
    private void ensureNotOnActiveTrip(Outlet outlet) {
        List<UUID> routeIds = routeOutletRepository.findRouteIdsByOutletId(outlet.getId());
        if (routeIds.isEmpty()) {
            return;
        }
        if (!tripClient.countActiveByRouteIds(routeIds).isEmpty()) {
            throw new BusinessException(ErrorCode.OUTLET_HAS_ACTIVE_TRIP,
                    "Outlet " + outlet.getName() + " sedang jadi perhentian trip berjalan, "
                            + "tunggu tripnya ditutup sebelum menghapus");
        }
    }

    private Outlet find(UUID id) {
        return outletRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Outlet " + id + " tidak ditemukan"));
    }

    /**
     * Cek bentrok id yang disuplai klien (J8) — {@code null} berarti server yang menerbitkan.
     *
     * <p><b>Query native yang MENEMBUS soft-delete.</b> {@code @SQLRestriction} membuat
     * {@code existsById} biasa buta terhadap outlet yang sudah dihapus, padahal barisnya
     * masih memegang primary key itu. Tanpa menembusnya, id yang bentrok dengan outlet
     * terhapus lolos pemeriksaan lalu gagal di level database — 500 tanpa keterangan, pada
     * perangkat yang tak bisa berbuat apa-apa dengannya.</p>
     */
    private void ensureIdAvailable(UUID id) {
        if (id != null && outletRepository.existsByIdIncludingDeleted(id)) {
            throw new BusinessException(ErrorCode.DUPLICATE_RESOURCE,
                    "Outlet dengan id '" + id + "' sudah ada");
        }
    }

    /** Cek duplikat code hanya bila diisi dan berubah (code nullable, owner-assigned). */
    private void ensureCodeAvailable(String code, String currentCode) {
        if (code != null && !code.equals(currentCode) && outletRepository.existsByCode(code)) {
            throw new BusinessException(ErrorCode.DUPLICATE_RESOURCE,
                    "Outlet dengan kode '" + code + "' sudah ada");
        }
    }

    /** Provinsi wajib ada — FK NOT NULL sejak V001, jadi id ngawur ditolak 404, bukan 500. */
    private Province findProvince(UUID provinceId) {
        return provinceRepository.findById(provinceId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Provinsi " + provinceId + " tidak ditemukan"));
    }

    /**
     * Price code OPSIONAL (§4.6): {@code null} berarti outlet memakai harga dasar.
     * Id yang tidak dikenal tetap ditolak 404 — diam-diam mengosongkannya akan
     * menurunkan harga seluruh produk di outlet itu tanpa siapa pun tahu.
     */
    private PriceCode findPriceCode(UUID priceCodeId) {
        if (priceCodeId == null) return null;
        return priceCodeRepository.findById(priceCodeId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Price code " + priceCodeId + " tidak ditemukan"));
    }

    private void apply(Outlet outlet, OutletRequest request) {
        outlet.setCode(request.code());
        outlet.setName(request.name());
        outlet.setAddress(request.address());
        outlet.setCity(request.city());
        outlet.setProvince(findProvince(request.provinceId()));
        outlet.setPriceCode(findPriceCode(request.priceCodeId()));
        outlet.setContactPerson(request.contactPerson());
        outlet.setContactPhone(request.contactPhone());
        /*
         * `null` berarti BIARKAN, bukan kosongkan — berbeda dari `priceCodeId` di atas yang
         * null-nya melepas penetapan. Sebabnya kolomnya NOT NULL: tidak ada keadaan "outlet
         * tanpa termin", jadi tidak ada nilai yang bisa mewakili "dihapus". Klien lama yang
         * belum mengirim field ini karena itu tidak mengubah termin yang sudah disepakati.
         */
        if (request.paymentTermDays() != null) {
            outlet.setPaymentTermDays(request.paymentTermDays());
        }
        outlet.setLatitude(request.latitude());
        outlet.setLongitude(request.longitude());
    }

    private OutletResponse toResponse(Outlet outlet) {
        Province province = outlet.getProvince();
        PriceCode priceCode = outlet.getPriceCode();
        return new OutletResponse(outlet.getId(), outlet.getCode(), outlet.getName(),
                outlet.getAddress(), outlet.getCity(), province.getId(), province.getName(),
                priceCode == null ? null : priceCode.getId(),
                priceCode == null ? null : priceCode.getName(),
                outlet.getContactPerson(), outlet.getContactPhone(), outlet.getPaymentTermDays(),
                outlet.getLatitude(), outlet.getLongitude(), outlet.getStatus(),
                outlet.getCreatedAt());
    }

    /** Pattern lowercase siap pakai — parameter null di lower() bikin PG gagal infer tipe. */
    private String likePattern(String search) {
        return search == null || search.isBlank()
                ? null : "%" + search.trim().toLowerCase() + "%";
    }
}
