package com.anekasnack.master.service.impl;

import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.master.entity.Outlet;
import com.anekasnack.master.entity.OutletStatus;
import com.anekasnack.master.entity.PriceCode;
import com.anekasnack.master.entity.Province;
import com.anekasnack.master.model.OutletRequest;
import com.anekasnack.master.model.OutletResponse;
import com.anekasnack.master.repository.OutletRepository;
import com.anekasnack.master.repository.PriceCodeRepository;
import com.anekasnack.master.repository.ProvinceRepository;
import com.anekasnack.master.service.OutletService;
import com.anekasnack.master.service.cache.MasterDataCache;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

import static com.anekasnack.master.service.cache.MasterDataCache.RES_OUTLETS;
import static com.anekasnack.master.service.cache.MasterDataCache.RES_PRICES;
import static com.anekasnack.master.service.cache.MasterDataCache.RES_ROUTES;

/**
 * Outlet (API_CONTRACT §4.5). Outlet buatan non-owner lahir PENDING_APPROVAL
 * dan baru aktif setelah di-approve Owner (FR-MD-04).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class OutletServiceImpl implements OutletService {

    private static final TypeReference<PageResponse<OutletResponse>> PAGE_TYPE =
            new TypeReference<>() {
            };

    private final OutletRepository outletRepository;
    private final ProvinceRepository provinceRepository;
    private final PriceCodeRepository priceCodeRepository;
    private final MasterDataCache cache;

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
    public PageResponse<OutletResponse> pendingApproval(Pageable pageable) {
        String params = "pending;" + PageResponses.params(pageable);
        return cache.list(RES_OUTLETS, params, PAGE_TYPE,
                () -> PageResponses.from(outletRepository
                        .findByStatus(OutletStatus.PENDING_APPROVAL, pageable)
                        .map(this::toResponse)));
    }

    @Override
    @Transactional(readOnly = true)
    public OutletResponse get(UUID id) {
        return toResponse(find(id));
    }

    @Override
    @Transactional
    public OutletResponse create(OutletRequest request, UUID userId, boolean isOwner) {
        ensureCodeAvailable(request.code(), null);
        Outlet outlet = new Outlet();
        apply(outlet, request);
        outlet.setCreatedByUserId(userId);
        if (isOwner) {
            // Owner tidak perlu menunggu approval dirinya sendiri.
            outlet.setStatus(OutletStatus.ACTIVE);
            outlet.setApprovedByUserId(userId);
            outlet.setApprovedAt(LocalDateTime.now());
        } else {
            outlet.setStatus(OutletStatus.PENDING_APPROVAL);
        }
        // saveAndFlush: @CreationTimestamp baru terisi saat flush — tanpa ini
        // createdAt di response create selalu null.
        OutletResponse response = toResponse(outletRepository.saveAndFlush(outlet));
        // RES_PRICES ikut: `outletCount` di daftar price code berubah oleh outlet baru
        // yang langsung memakai sebuah code — tanpa tabel harga disentuh sama sekali.
        cache.bumpVersion(RES_OUTLETS, RES_PRICES);
        log.info("Outlet {} dibuat dengan status {}", response.name(), response.status());
        return response;
    }

    @Override
    @Transactional
    public OutletResponse update(UUID id, OutletRequest request) {
        Outlet outlet = find(id);
        ensureCodeAvailable(request.code(), outlet.getCode());
        apply(outlet, request);
        // outletName menumpang di susunan outlet list routes → ikut naik. RES_PRICES juga:
        // mengganti price code sebuah outlet mengubah `outletCount` dua price code
        // sekaligus (yang ditinggalkan dan yang dituju).
        cache.bumpVersion(RES_OUTLETS, RES_ROUTES, RES_PRICES);
        cache.evict(MasterDataCache.outletKey(id));
        return toResponse(outlet);
    }

    @Override
    @Transactional
    public OutletResponse approve(UUID id, UUID approverUserId, String notes) {
        Outlet outlet = find(id);
        if (outlet.getStatus() != OutletStatus.PENDING_APPROVAL) {
            throw new BusinessException(ErrorCode.OUTLET_NOT_PENDING,
                    "Outlet berstatus " + outlet.getStatus() + ", tidak bisa di-approve");
        }
        outlet.setStatus(OutletStatus.ACTIVE);
        outlet.setApprovedByUserId(approverUserId);
        outlet.setApprovedAt(LocalDateTime.now());
        outlet.setApprovalNotes(notes);
        cache.bumpVersion(RES_OUTLETS);
        cache.evict(MasterDataCache.outletKey(id));
        log.info("Outlet {} di-approve", outlet.getName());
        return toResponse(outlet);
    }

    @Override
    @Transactional
    public void delete(UUID id) {
        Outlet outlet = find(id);
        outletRepository.delete(outlet);
        // prices ikut: `outletCount` price code yang dipakainya berkurang satu.
        cache.bumpVersion(RES_OUTLETS, RES_ROUTES, RES_PRICES);
        cache.evict(MasterDataCache.outletKey(id));
        log.info("Outlet {} dihapus (soft)", outlet.getName());
    }

    /** Kontrak lintas modul (OutletClient) — di-cache per-entity. */
    @Override
    @Transactional(readOnly = true)
    public Optional<OutletClientResponse> getOutlet(UUID outletId) {
        return cache.entity(MasterDataCache.outletKey(outletId), OutletClientResponse.class,
                () -> outletRepository.findById(outletId)
                        .map(o -> new OutletClientResponse(o.getId(), o.getName(),
                                o.getStatus().name())));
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
        return outletRepository.findAllById(outletIds).stream()
                .map(o -> new OutletClientResponse(o.getId(), o.getName(), o.getStatus().name()))
                .collect(Collectors.toMap(OutletClientResponse::id, r -> r));
    }

    private Outlet find(UUID id) {
        return outletRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Outlet " + id + " tidak ditemukan"));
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
                outlet.getContactPerson(), outlet.getContactPhone(),
                outlet.getLatitude(), outlet.getLongitude(), outlet.getStatus(),
                outlet.getCreatedAt(), outlet.getApprovedAt(), outlet.getApprovalNotes());
    }

    /** Pattern lowercase siap pakai — parameter null di lower() bikin PG gagal infer tipe. */
    private String likePattern(String search) {
        return search == null || search.isBlank()
                ? null : "%" + search.trim().toLowerCase() + "%";
    }
}
