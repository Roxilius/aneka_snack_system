package com.anekasnack.master.service.impl;

import com.anekasnack.master.entity.Outlet;
import com.anekasnack.master.entity.Route;
import com.anekasnack.master.entity.RouteOutlet;
import com.anekasnack.master.model.AssignRouteOutletsRequest;
import com.anekasnack.master.model.RouteRequest;
import com.anekasnack.master.model.RouteResponse;
import com.anekasnack.master.repository.OutletRepository;
import com.anekasnack.master.repository.RouteOutletRepository;
import com.anekasnack.master.repository.RouteRepository;
import com.anekasnack.master.service.cache.MasterDataCache;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.trip.client.TripClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RouteServiceTest {

    @Mock
    private RouteRepository routeRepository;
    @Mock
    private RouteOutletRepository routeOutletRepository;
    @Mock
    private OutletRepository outletRepository;
    @Mock
    private TripClient tripClient;
    @Mock
    private MasterDataCache cache;

    @InjectMocks
    private RouteServiceImpl routeService;

    private Route route;
    private Outlet outletA;
    private Outlet outletB;

    @BeforeEach
    void setUp() {
        route = new Route();
        route.setId(UUID.randomUUID());
        route.setName("Rute Aceh");

        outletA = new Outlet();
        outletA.setId(UUID.randomUUID());
        outletA.setName("Toko Sumber Rejeki");
        outletB = new Outlet();
        outletB.setId(UUID.randomUUID());
        outletB.setName("Kedai Uni Ros");
    }

    private RouteOutlet assignment(Outlet outlet, int seq) {
        RouteOutlet ro = new RouteOutlet();
        ro.setRoute(route);
        ro.setOutlet(outlet);
        ro.setSequenceOrder(seq);
        return ro;
    }

    /** outletIds saat create → sequenceOrder berjalan 1..n sesuai urutan kirim. */
    @Test
    @SuppressWarnings("unchecked")
    void createDenganOutletIdsMemberiUrutanBerjalan() {
        when(routeRepository.save(any())).thenReturn(route);
        when(outletRepository.findAllById(anyCollection())).thenReturn(List.of(outletA, outletB));
        when(outletRepository.getReferenceById(outletA.getId())).thenReturn(outletA);
        when(outletRepository.getReferenceById(outletB.getId())).thenReturn(outletB);
        when(routeOutletRepository.findByRouteIdOrderBySequenceOrder(route.getId()))
                .thenReturn(List.of(assignment(outletA, 1), assignment(outletB, 2)));

        RouteResponse response = routeService.create(new RouteRequest("Rute Aceh", null,
                List.of(outletA.getId(), outletB.getId())));

        ArgumentCaptor<List<RouteOutlet>> captor = ArgumentCaptor.forClass(List.class);
        verify(routeOutletRepository).saveAll(captor.capture());
        assertThat(captor.getValue()).extracting(RouteOutlet::getSequenceOrder)
                .containsExactly(1, 2);
        assertThat(response.outlets()).extracting(RouteResponse.OutletOrderItem::outletName)
                .containsExactly("Toko Sumber Rejeki", "Kedai Uni Ros");
        verify(cache).bumpVersion(MasterDataCache.RES_ROUTES);
    }

    /** Pola replace: susunan lama dibuang seluruhnya sebelum susunan baru masuk. */
    @Test
    void assignOutletsMenggantiSeluruhSusunan() {
        when(routeRepository.findById(route.getId())).thenReturn(Optional.of(route));
        when(outletRepository.findAllById(anyCollection())).thenReturn(List.of(outletB));
        when(outletRepository.getReferenceById(outletB.getId())).thenReturn(outletB);
        when(routeOutletRepository.findByRouteIdOrderBySequenceOrder(route.getId()))
                .thenReturn(List.of(assignment(outletB, 1)));

        RouteResponse response = routeService.assignOutlets(route.getId(),
                new AssignRouteOutletsRequest(List.of(
                        new AssignRouteOutletsRequest.Item(outletB.getId(), 1))));

        verify(routeOutletRepository).deleteByRouteId(route.getId());
        assertThat(response.outlets()).hasSize(1);
        verify(cache).bumpVersion(MasterDataCache.RES_ROUTES);
    }

    @Test
    void assignOutletsDuplikatDitolak400() {
        when(routeRepository.findById(route.getId())).thenReturn(Optional.of(route));

        assertThatThrownBy(() -> routeService.assignOutlets(route.getId(),
                new AssignRouteOutletsRequest(List.of(
                        new AssignRouteOutletsRequest.Item(outletA.getId(), 1),
                        new AssignRouteOutletsRequest.Item(outletA.getId(), 2)))))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED));
        verify(routeOutletRepository, never()).deleteByRouteId(any());
    }

    @Test
    void assignOutletsOutletTakDikenal404() {
        when(routeRepository.findById(route.getId())).thenReturn(Optional.of(route));
        when(outletRepository.findAllById(anyCollection())).thenReturn(List.of());

        assertThatThrownBy(() -> routeService.assignOutlets(route.getId(),
                new AssignRouteOutletsRequest(List.of(
                        new AssignRouteOutletsRequest.Item(outletA.getId(), 1)))))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(routeOutletRepository, never()).deleteByRouteId(any());
    }

    /** Daftar kosong = "keluarkan seluruh outlet" — perintah yang sah sejak @NotEmpty dibuang. */
    @Test
    void assignOutletsDaftarKosongMengosongkanRute() {
        when(routeRepository.findById(route.getId())).thenReturn(Optional.of(route));
        when(routeOutletRepository.findByRouteIdOrderBySequenceOrder(route.getId()))
                .thenReturn(List.of());

        RouteResponse response = routeService.assignOutlets(route.getId(),
                new AssignRouteOutletsRequest(List.of()));

        verify(routeOutletRepository).deleteByRouteId(route.getId());
        assertThat(response.outlets()).isEmpty();
        assertThat(response.outletCount()).isZero();
    }

    @Test
    void deleteSoftDeleteDanBumpVersi() {
        when(routeRepository.findById(route.getId())).thenReturn(Optional.of(route));
        when(tripClient.existsActiveByRouteId(route.getId())).thenReturn(false);

        routeService.delete(route.getId());

        verify(routeRepository).delete(route);
        verify(cache).bumpVersion(MasterDataCache.RES_ROUTES);
    }

    /**
     * Guard D-2. Tak ada FK yang menahan rute yang sedang disusuri trip (FK lintas modul
     * sengaja dilepas, PDD §2.4.2), jadi penolakannya harus datang dari service.
     * 400, bukan 409 — pola CategoryServiceImpl.delete / PriceCodeServiceImpl.delete.
     */
    @Test
    void deleteDitolakSaatRuteMasihDipakaiTripBerjalan() {
        when(routeRepository.findById(route.getId())).thenReturn(Optional.of(route));
        when(tripClient.existsActiveByRouteId(route.getId())).thenReturn(true);

        assertThatThrownBy(() -> routeService.delete(route.getId()))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED));

        verify(routeRepository, never()).delete(any());
        verify(cache, never()).bumpVersion(any());
    }

    /** Guard D-3: cerminan partial unique index uq_routes_name_active (V005). */
    @Test
    void createNamaDuplikatDitolak409() {
        Route lain = new Route();
        lain.setId(UUID.randomUUID());
        lain.setName("Rute Aceh");
        when(routeRepository.findByNameIgnoreCase("Rute Aceh")).thenReturn(Optional.of(lain));

        assertThatThrownBy(() -> routeService.create(new RouteRequest("Rute Aceh", null, null)))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.DUPLICATE_RESOURCE));

        verify(routeRepository, never()).save(any());
    }

    @Test
    void updateNamaDuplikatMilikRuteLainDitolak409() {
        Route lain = new Route();
        lain.setId(UUID.randomUUID());
        lain.setName("Rute Sumbar");
        when(routeRepository.findById(route.getId())).thenReturn(Optional.of(route));
        when(routeRepository.findByNameIgnoreCase("Rute Sumbar")).thenReturn(Optional.of(lain));

        assertThatThrownBy(() -> routeService.update(route.getId(),
                new RouteRequest("Rute Sumbar", null, null)))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.DUPLICATE_RESOURCE));
    }

    /** Menyunting deskripsi tanpa mengubah nama TIDAK boleh bentrok dengan dirinya sendiri. */
    @Test
    void updateNamaSamaDenganMilikSendiriTetapBoleh() {
        when(routeRepository.findById(route.getId())).thenReturn(Optional.of(route));
        when(routeRepository.findByNameIgnoreCase("Rute Aceh")).thenReturn(Optional.of(route));
        when(routeOutletRepository.findByRouteIdOrderBySequenceOrder(route.getId()))
                .thenReturn(List.of(assignment(outletA, 1)));

        RouteResponse response = routeService.update(route.getId(),
                new RouteRequest("Rute Aceh", "Lewat Medan", null));

        assertThat(response.description()).isEqualTo("Lewat Medan");
        assertThat(response.outletCount()).isEqualTo(1);
    }

    /**
     * PENJAGA ANTI-N+1. Jumlah trip sehalaman ditanyakan SEKALI lewat kontrak batch,
     * bukan sekali per baris — regresi ke pemanggilan per-baris gagal di sini, bukan
     * baru terasa setelah data lapangan menumpuk.
     */
    @Test
    @SuppressWarnings("unchecked")
    void listMenanyakanJumlahTripSekaliUntukSeluruhHalaman() {
        Route kedua = new Route();
        kedua.setId(UUID.randomUUID());
        kedua.setName("Rute Sumbar");
        Route ketiga = new Route();
        ketiga.setId(UUID.randomUUID());
        ketiga.setName("Rute Riau");

        Pageable pageable = PageRequest.of(0, 20);
        when(cache.list(any(), any(), any(), any()))
                .thenAnswer(inv -> ((Supplier<Object>) inv.getArgument(3)).get());
        when(routeRepository.search(null, pageable))
                .thenReturn(new PageImpl<>(List.of(route, kedua, ketiga), pageable, 3));
        when(routeOutletRepository.findByRouteIdInOrderBySequenceOrder(anyCollection()))
                .thenReturn(List.of(assignment(outletA, 1), assignment(outletB, 2)));
        when(tripClient.countActiveByRouteIds(anyCollection()))
                .thenReturn(Map.of(route.getId(), 2L));

        var page = routeService.list(null, pageable);

        verify(tripClient, times(1)).countActiveByRouteIds(anyCollection());
        verify(tripClient, never()).existsActiveByRouteId(any());
        assertThat(page.content()).extracting(RouteResponse::tripCount)
                // Rute yang tak muncul di hasil `group by` berarti NOL, bukan hilang.
                .containsExactly(2L, 0L, 0L);
        assertThat(page.content().getFirst().outletCount()).isEqualTo(2);
    }

    /** Rute yang baru lahir mustahil sudah dipakai trip — jangan buang query untuk itu. */
    @Test
    void createTidakBertanyaKeModulTrip() {
        when(routeRepository.save(any())).thenReturn(route);

        RouteResponse response = routeService.create(new RouteRequest("Rute Aceh", null, null));

        assertThat(response.tripCount()).isZero();
        verifyNoInteractions(tripClient);
    }
}
