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
import com.anekasnack.master.repository.RouteOutletRepository;
import com.anekasnack.master.service.cache.MasterDataCache;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.sales.client.SalesReceivableClient;
import com.anekasnack.trip.client.TripClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OutletServiceTest {

    private static final UUID OWNER_ID = UUID.randomUUID();
    private static final UUID SALES_ID = UUID.randomUUID();

    @Mock
    private OutletRepository outletRepository;
    @Mock
    private ProvinceRepository provinceRepository;
    @Mock
    private PriceCodeRepository priceCodeRepository;
    /*
     * Ketiga mock di bawah tidak di-stub satu pun test, tapi WAJIB ada: @InjectMocks
     * memilih konstruktor terbesar dan mengisi dependency tanpa mock padanan dengan
     * null, sehingga deleteSoftDeleteBumpDanEvict() NPE sebelum sampai ke assertion-nya.
     * Jawaban default Mockito (false / List kosong) berarti kedua guard hapus lolos —
     * persis keadaan yang dipotret test itu.
     */
    @Mock
    private RouteOutletRepository routeOutletRepository;
    @Mock
    private SalesReceivableClient salesReceivableClient;
    @Mock
    private TripClient tripClient;
    @Mock
    private MasterDataCache cache;

    @InjectMocks
    private OutletServiceImpl outletService;

    private Outlet pending;
    private Province sumut;

    @BeforeEach
    void setUp() {
        sumut = new Province();
        sumut.setId(UUID.randomUUID());
        sumut.setCode("12");
        sumut.setName("Sumatera Utara");

        pending = new Outlet();
        pending.setId(UUID.randomUUID());
        pending.setName("Toko Maju Jaya");
        pending.setProvince(sumut);
        pending.setStatus(OutletStatus.PENDING_APPROVAL);
        pending.setCreatedByUserId(SALES_ID);
    }

    /** Setiap jalur tulis me-resolve provinsi dari FK — stub-nya dipakai bersama. */
    private void stubProvince() {
        when(provinceRepository.findById(sumut.getId())).thenReturn(Optional.of(sumut));
    }

    private OutletRequest request() {
        return new OutletRequest(null, "Toko Maju Jaya", "Jl. Sudirman No. 5",
                // paymentTermDays null = pakai baku entity (60 hari), bukan "tanpa termin".
                "Medan", sumut.getId(), null, "Pak Ucok", "+628111000222", null, null, null);
    }

    /** FR-MD-04: outlet buatan owner tidak perlu menunggu approval dirinya sendiri. */
    @Test
    void createOlehOwnerLangsungActiveDenganApprovedByTerisi() {
        stubProvince();
        when(outletRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));

        OutletResponse response = outletService.create(request(), OWNER_ID, true);

        assertThat(response.status()).isEqualTo(OutletStatus.ACTIVE);
        assertThat(response.approvedAt()).isNotNull();
        assertThat(response.provinceId()).isEqualTo(sumut.getId());
        assertThat(response.provinceName()).isEqualTo("Sumatera Utara");
        assertThat(response.priceCodeId()).as("tanpa price code = pakai harga dasar").isNull();
        // RES_PRICES ikut: outlet baru mengubah `outletCount` di daftar price code.
        verify(cache).bumpVersion(MasterDataCache.RES_OUTLETS, MasterDataCache.RES_PRICES);
    }

    @Test
    void createOlehSalesLahirPendingApproval() {
        stubProvince();
        when(outletRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));

        OutletResponse response = outletService.create(request(), SALES_ID, false);

        assertThat(response.status()).isEqualTo(OutletStatus.PENDING_APPROVAL);
        assertThat(response.approvedAt()).isNull();
    }

    @Test
    void createKodeDuplikatDitolak409() {
        OutletRequest withCode = new OutletRequest("OL-001", "Toko", "Jl.", "Medan",
                sumut.getId(), null, null, null, null, null, null);
        when(outletRepository.existsByCode("OL-001")).thenReturn(true);

        assertThatThrownBy(() -> outletService.create(withCode, OWNER_ID, true))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.DUPLICATE_RESOURCE));
    }

    /**
     * Assignment price code (§4.6). Titik assign SATU-SATUNYA memang di outlet —
     * layar Pricing hanya menampilkan berapa outlet memakai sebuah code.
     */
    @Test
    void createDenganPriceCodeMengisiIdDanNamanya() {
        PriceCode grosir = new PriceCode();
        grosir.setId(UUID.randomUUID());
        grosir.setCode("A");
        grosir.setName("Harga Grosir");
        stubProvince();
        when(priceCodeRepository.findById(grosir.getId())).thenReturn(Optional.of(grosir));
        when(outletRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));

        OutletResponse response = outletService.create(new OutletRequest(null, "Toko", "Jl.",
                "Medan", sumut.getId(), grosir.getId(), null, null, null, null, null), OWNER_ID, true);

        assertThat(response.priceCodeId()).isEqualTo(grosir.getId());
        assertThat(response.priceCodeName()).isEqualTo("Harga Grosir");
    }

    /**
     * priceCodeId ngawur ditolak 404, TIDAK diam-diam dikosongkan: mengosongkannya
     * berarti seluruh produk di outlet itu turun ke harga dasar tanpa siapa pun tahu.
     */
    @Test
    void createDenganPriceCodeIdTakDikenalDitolak404() {
        UUID hilang = UUID.randomUUID();
        stubProvince();
        when(priceCodeRepository.findById(hilang)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> outletService.create(new OutletRequest(null, "Toko", "Jl.",
                "Medan", sumut.getId(), hilang, null, null, null, null, null), OWNER_ID, true))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("Price code");
    }

    /** provinceId ngawur = 404 yang bisa dijelaskan, bukan 500 dari FK violation. */
    @Test
    void createDenganProvinceIdTakDikenalDitolak404() {
        UUID hilang = UUID.randomUUID();
        OutletRequest withBadProvince = new OutletRequest(null, "Toko", "Jl.", "Medan",
                hilang, null, null, null, null, null, null);
        when(provinceRepository.findById(hilang)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> outletService.create(withBadProvince, OWNER_ID, true))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void approveOutletPendingMenjadiActiveDenganNotesTersimpan() {
        when(outletRepository.findById(pending.getId())).thenReturn(Optional.of(pending));

        OutletResponse response = outletService.approve(pending.getId(), OWNER_ID,
                "Verifikasi lapangan OK");

        assertThat(response.status()).isEqualTo(OutletStatus.ACTIVE);
        assertThat(response.approvedAt()).isNotNull();
        assertThat(response.approvalNotes()).isEqualTo("Verifikasi lapangan OK");
        assertThat(pending.getApprovedByUserId()).isEqualTo(OWNER_ID);
        verify(cache).bumpVersion(MasterDataCache.RES_OUTLETS);
        verify(cache).evict(MasterDataCache.outletKey(pending.getId()));
    }

    @Test
    void approveOutletNonPendingDitolak422() {
        pending.setStatus(OutletStatus.ACTIVE);
        when(outletRepository.findById(pending.getId())).thenReturn(Optional.of(pending));

        assertThatThrownBy(() -> outletService.approve(pending.getId(), OWNER_ID, null))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.OUTLET_NOT_PENDING));
    }

    /** outletName menumpang di list routes → update/delete bump dua resource. */
    @Test
    void updateBumpOutletsDanRoutesSertaEvict() {
        stubProvince();
        when(outletRepository.findById(pending.getId())).thenReturn(Optional.of(pending));

        outletService.update(pending.getId(), request());

        // RES_PRICES ikut: mengganti price code sebuah outlet mengubah `outletCount`
        // dua price code sekaligus, tanpa satu baris harga pun disentuh.
        verify(cache).bumpVersion(MasterDataCache.RES_OUTLETS, MasterDataCache.RES_ROUTES,
                MasterDataCache.RES_PRICES);
        verify(cache).evict(MasterDataCache.outletKey(pending.getId()));
    }

    @Test
    void deleteSoftDeleteBumpDanEvict() {
        when(outletRepository.findById(pending.getId())).thenReturn(Optional.of(pending));

        outletService.delete(pending.getId());

        verify(outletRepository).delete(pending);
        // prices ikut di-bump: `outletCount` price code yang dipakainya berkurang satu.
        verify(cache).bumpVersion(MasterDataCache.RES_OUTLETS, MasterDataCache.RES_ROUTES,
                MasterDataCache.RES_PRICES);
        verify(cache).evict(MasterDataCache.outletKey(pending.getId()));
    }

    @Test
    @SuppressWarnings("unchecked")
    void getOutletMelewatiCachePerEntityDenganStatusString() {
        when(cache.entity(anyString(), eq(OutletClientResponse.class), any()))
                .thenAnswer(inv -> ((Supplier<Optional<OutletClientResponse>>) inv.getArgument(2)).get());
        when(outletRepository.findByIdWithProvince(pending.getId())).thenReturn(Optional.of(pending));

        Optional<OutletClientResponse> result = outletService.getOutlet(pending.getId());

        assertThat(result).hasValueSatisfying(o ->
                assertThat(o.status()).isEqualTo("PENDING_APPROVAL"));
    }
}
