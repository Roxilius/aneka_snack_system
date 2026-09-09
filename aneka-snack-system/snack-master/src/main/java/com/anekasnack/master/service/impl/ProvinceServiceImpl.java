package com.anekasnack.master.service.impl;

import com.anekasnack.master.client.ProvinceClientResponse;
import com.anekasnack.master.entity.Province;
import com.anekasnack.master.model.ProvinceResponse;
import com.anekasnack.master.repository.ProvinceRepository;
import com.anekasnack.master.service.ProvinceService;
import com.anekasnack.master.service.cache.MasterDataCache;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;

import java.util.List;
import java.util.UUID;

import static com.anekasnack.master.service.cache.MasterDataCache.RES_PROVINCES;

/**
 * Provinsi (API_CONTRACT §4.8). Baca-saja: isinya di-seed migrasi V002 dan tidak
 * punya endpoint tulis, sehingga {@code bumpVersion} tak pernah dipanggil —
 * versinya diam di 0 dan TTL 15 menit yang menyegarkan cache bila seed diubah.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ProvinceServiceImpl implements ProvinceService {

    private static final TypeReference<PageResponse<ProvinceResponse>> PAGE_TYPE =
            new TypeReference<>() {
            };

    private final ProvinceRepository provinceRepository;
    private final MasterDataCache cache;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ProvinceResponse> list(String search, Pageable pageable) {
        String params = search + ";" + PageResponses.params(pageable);
        return cache.list(RES_PROVINCES, params, PAGE_TYPE,
                () -> PageResponses.from(provinceRepository
                        .search(likePattern(search), pageable)
                        .map(this::toResponse)));
    }

    /**
     * Dipakai layar untuk melabeli filter yang URL-nya hanya menyimpan id.
     *
     * <p>TIDAK menyaring {@code isActive}: provinsi yang sudah dinonaktifkan masih
     * menempel pada outlet lama, dan menolak melabelinya akan menampilkan UUID
     * mentah di layar.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public ProvinceResponse get(UUID id) {
        return provinceRepository.findById(id)
                .map(this::toResponse)
                .orElseThrow(() -> new ResourceNotFoundException("Provinsi " + id + " tidak ditemukan"));
    }

    /**
     * Kontrak lintas modul ({@link com.anekasnack.master.client.ProvinceClient}) — bahan
     * muatan {@code /sync/pull}.
     *
     * <p>Sengaja TANPA cache: 38 baris dari tabel yang tak punya endpoint tulis sama sekali,
     * dan satu round-trip DB per sinkron sudah optimal. Menambahkan lapisan cache di sini
     * berarti satu kunci lagi yang harus dipikirkan setiap kali seed V002 diubah, demi
     * penghematan yang tak terukur.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public List<ProvinceClientResponse> listActiveProvinces() {
        return provinceRepository.findAllActive().stream()
                .map(p -> new ProvinceClientResponse(p.getId(), p.getName()))
                .toList();
    }

    private ProvinceResponse toResponse(Province province) {
        return new ProvinceResponse(province.getId(), province.getCode(), province.getName());
    }

    /** Pattern lowercase siap pakai — parameter null di lower() bikin PG gagal infer tipe. */
    private String likePattern(String search) {
        return search == null || search.isBlank()
                ? null : "%" + search.trim().toLowerCase() + "%";
    }
}
