package com.anekasnack.master.service.impl;

import com.anekasnack.master.client.RouteClientResponse;
import com.anekasnack.master.client.RouteOutletClientResponse;
import com.anekasnack.master.entity.Outlet;
import com.anekasnack.master.entity.Route;
import com.anekasnack.master.entity.RouteOutlet;
import com.anekasnack.master.repository.IdCount;
import com.anekasnack.master.repository.RouteOutletRepository;
import com.anekasnack.master.repository.RouteRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Kontrak baca rute untuk modul trip — batch, tanpa N+1. */
@ExtendWith(MockitoExtension.class)
class RouteClientImplTest {

    private static final UUID ACEH = UUID.randomUUID();
    private static final UUID SUMBAR = UUID.randomUUID();

    @Mock
    private RouteRepository routeRepository;
    @Mock
    private RouteOutletRepository routeOutletRepository;

    @InjectMocks
    private RouteClientImpl routeClient;

    @Test
    @DisplayName("jumlah outlet seluruh halaman ditanyakan SEKALI, bukan per rute")
    void jumlahOutletDitanyakanSekaliPerHalaman() {
        when(routeRepository.findAllById(List.of(ACEH, SUMBAR)))
                .thenReturn(List.of(rute(ACEH, "Rute Aceh"), rute(SUMBAR, "Rute Sumbar")));
        when(routeOutletRepository.countOutletsByRouteIds(any()))
                .thenReturn(List.of(new IdCount(ACEH, 5L)));

        Map<UUID, RouteClientResponse> hasil = routeClient.getRoutes(List.of(ACEH, SUMBAR));

        assertThat(hasil.get(ACEH).outletCount()).isEqualTo(5);
        // Rute Sumbar sengaja absen dari hasil group by — absen berarti nol, bukan hilang.
        assertThat(hasil.get(SUMBAR).name()).isEqualTo("Rute Sumbar");
        assertThat(hasil.get(SUMBAR).outletCount()).isZero();

        verify(routeOutletRepository, times(1)).countOutletsByRouteIds(anyCollection());
        verify(routeOutletRepository, never()).countByRouteId(any());
    }

    @Test
    @DisplayName("rute yang tidak ditemukan cukup absen dari hasil, bukan melempar")
    void ruteTidakDitemukanAbsen() {
        when(routeRepository.findAllById(List.of(ACEH))).thenReturn(List.of());

        assertThat(routeClient.getRoutes(List.of(ACEH))).isEmpty();
        verifyNoInteractions(routeOutletRepository);
    }

    @Test
    @DisplayName("permintaan kosong tidak menyentuh database sama sekali")
    void permintaanKosongTidakMenyentuhDatabase() {
        assertThat(routeClient.getRoutes(List.of())).isEmpty();

        verifyNoInteractions(routeRepository);
        verifyNoInteractions(routeOutletRepository);
    }

    @Test
    @DisplayName("susunan outlet mempertahankan sequenceOrder dari query")
    void susunanOutletTerurut() {
        when(routeOutletRepository.findByRouteIdOrderBySequenceOrder(ACEH)).thenReturn(List.of(
                perhentian("Toko Sumber Rejeki", 1),
                perhentian("Toko Berkah Jaya", 2)));

        List<RouteOutletClientResponse> hasil = routeClient.getRouteOutlets(ACEH);

        assertThat(hasil).extracting(RouteOutletClientResponse::outletName)
                .containsExactly("Toko Sumber Rejeki", "Toko Berkah Jaya");
        assertThat(hasil).extracting(RouteOutletClientResponse::sequenceOrder)
                .containsExactly(1, 2);
    }

    @Test
    @DisplayName("rute tanpa outlet mengembalikan daftar kosong — keadaan sah, bukan galat")
    void ruteTanpaOutletMengembalikanKosong() {
        when(routeOutletRepository.findByRouteIdOrderBySequenceOrder(SUMBAR)).thenReturn(List.of());

        assertThat(routeClient.getRouteOutlets(SUMBAR)).isEmpty();
    }

    @Test
    @DisplayName("countOutlets dihitung di database — guard POST /trips E2")
    void countOutletsDihitungDiDatabase() {
        when(routeOutletRepository.countByRouteId(SUMBAR)).thenReturn(0L);

        assertThat(routeClient.countOutlets(SUMBAR)).isZero();
    }

    private static Route rute(UUID id, String name) {
        Route route = new Route();
        route.setId(id);
        route.setName(name);
        route.setActive(true);
        return route;
    }

    private static RouteOutlet perhentian(String outletName, int urutan) {
        Outlet outlet = new Outlet();
        outlet.setId(UUID.randomUUID());
        outlet.setName(outletName);
        RouteOutlet ro = new RouteOutlet();
        ro.setOutlet(outlet);
        ro.setSequenceOrder(urutan);
        return ro;
    }
}
